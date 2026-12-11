import { forwardRef, useImperativeHandle, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { useLinks, useTable } from "../../lib/hooks";
import { ITEM_FIELDS, validateItemData } from "../../domain/items";
import { QUESTION_SPECS, titleOf } from "../../domain/game-questions";
import { Button, ErrorNotice, Field, Select, TextArea, TextInput } from "../../ui";

/** Lo que el editor del juego necesita para guardar el borrador de pregunta junto con los cambios del juego. */
export interface GameQuestionsHandle {
  /** Guarda el borrador si tiene algo escrito. Devuelve el error a mostrar, o null si todo quedó bien. */
  flushDraft: () => Promise<string | null>;
}

/** Preguntas del juego: lista y formulario para agregar sin salir del editor. */
export const GameQuestions = forwardRef<GameQuestionsHandle, { game: Row; onError: (m: string | null) => void; onCollection?: (id: string) => void }>(
  function GameQuestions({ game, onError, onCollection }, ref) {
    const kind = String(game.game_type);
    const spec = QUESTION_SPECS[kind];
    const items = useTable("items");
    const links = useLinks("item_collections", "collection_id", "item_id");
    const [data, setData] = useState<Record<string, string>>({ valor: "verdadero" });
    const [saving, setSaving] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [collectionId, setCollectionId] = useState<string | null>(game.collection_id ? String(game.collection_id) : null);

    const ensureCollection = async (): Promise<string> => {
      if (collectionId) return collectionId;
      const row = await db.create("collections", { name: `Juego · ${String(game.name)}` });
      await db.update("games", game.id, { collection_id: row.id });
      setCollectionId(row.id);
      onCollection?.(row.id);
      return row.id;
    };

    /** Arma la pregunta a partir del formulario y valida. Devuelve el mensaje de error si algo falta. */
    const buildPayload = (): { payload: Record<string, unknown> } | { error: string } => {
      if (!spec) return { error: "Este tipo de juego no tiene preguntas." };
      const payload: Record<string, unknown> = { ...(spec.defaults ?? {}) };
      for (const key of spec.keys) {
        const value = (data[key] ?? "").trim();
        if (value) payload[key] = value;
      }
      const problems = validateItemData(spec.itemType, payload);
      if (problems.length > 0) return { error: problems[0] };
      if (kind === "trivia" && !payload.opciones_incorrectas) return { error: "Agregá al menos una respuesta incorrecta." };
      if (kind === "completar_espacios" && !String(payload.texto).includes("[")) return { error: "Encerrá la respuesta correcta entre corchetes." };
      if (kind === "verdadero_falso" && !["verdadero", "falso"].includes(String(payload.valor ?? ""))) return { error: "Elegí si la afirmación es verdadera o falsa." };
      return { payload };
    };

    /** Hay algo escrito en el formulario (sin contar el valor por defecto de verdadero/falso). */
    const hasDraft = () => !!spec && spec.keys.some((k) => k !== "valor" && (data[k] ?? "").trim() !== "");

    const storeItem = async (payload: Record<string, unknown>) => {
      if (!spec) return;
      const cid = await ensureCollection();
      const row = await db.create("items", { item_type: spec.itemType, language: "en", data: JSON.stringify(payload) });
      await db.setLinks("item_collections", row.id, [cid]);
      setData({ valor: "verdadero" });
    };

    const add = async () => {
      setLocalError(null);
      const built = buildPayload();
      if ("error" in built) return setLocalError(built.error);
      setSaving(true);
      try {
        await storeItem(built.payload);
        onError(null);
      } catch (e) {
        setLocalError(errorText(e));
      } finally {
        setSaving(false);
      }
    };

    useImperativeHandle(ref, () => ({
      flushDraft: async () => {
        if (!hasDraft()) return null;
        const built = buildPayload();
        if ("error" in built) {
          setLocalError(built.error);
          return built.error;
        }
        try {
          await storeItem(built.payload);
          setLocalError(null);
          return null;
        } catch (e) {
          const message = errorText(e);
          setLocalError(message);
          return message;
        }
      },
    }));

    if (!spec) return null;

    const members = items.rows.filter((it) => collectionId && links.get(collectionId)?.has(String(it.id)) && it.item_type === spec.itemType);
    const fields = ITEM_FIELDS[spec.itemType].filter((f) => spec.keys.includes(f.key));

    const remove = async (id: string) => {
      try {
        await db.trash("items", id);
      } catch (e) {
        onError(errorText(e));
      }
    };

    return (
      <section className="space-y-3 rounded-2xl bg-white/60 p-4">
        <div className="flex items-center justify-between">
          <span className="section-label">Preguntas del juego · {members.length}</span>
        </div>
        <p className="text-xs text-slate-text">{spec.help}</p>

        {members.length > 0 && (
          <ul className="max-h-48 space-y-1 overflow-y-auto scroll-thin">
            {members.map((it) => {
              const d = JSON.parse(typeof it.data === "string" ? it.data : "{}") as Record<string, unknown>;
              return (
                <li key={it.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs">
                  <span className="min-w-0 truncate">{titleOf(d, spec.title)}</span>
                  <button type="button" aria-label="Quitar pregunta" onClick={() => remove(String(it.id))} className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-slate-text hover:bg-rosa hover:text-white">
                    <Trash2 size={12} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="space-y-2 rounded-xl border border-dashed border-silver p-3">
          <div className="text-xs font-semibold">Agregar una pregunta</div>
          {fields.map((f) => {
            if (f.key === "valor") {
              return (
                <Field key={f.key} label="¿Es verdadera o falsa?">
                  <Select value={data.valor ?? "verdadero"} onChange={(e) => setData({ ...data, valor: e.target.value })}>
                    <option value="verdadero">Verdadera</option>
                    <option value="falso">Falsa</option>
                  </Select>
                </Field>
              );
            }
            const value = data[f.key] ?? "";
            const set = (v: string) => setData({ ...data, [f.key]: v });
            return f.multiline ? (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <TextArea rows={2} value={value} onChange={(e) => set(e.target.value)} />
              </Field>
            ) : (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <TextInput value={value} onChange={(e) => set(e.target.value)} />
              </Field>
            );
          })}
          <ErrorNotice message={localError} />
          <Button variant="primary" icon={<Plus size={13} />} onClick={add} disabled={saving}>
            Agregar pregunta
          </Button>
          <p className="text-xs text-slate-text">Si escribiste algo y no tocaste «Agregar pregunta», se guarda igual al tocar «Guardar cambios».</p>
        </div>
      </section>
    );
  },
);
