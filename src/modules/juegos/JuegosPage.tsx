import { useMemo, useState } from "react";
import { Copy, Pencil, Play, Plus, Star, Trash2 } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { bool, parseJson, toFlag } from "../../lib/format";
import { useLinks, useTable } from "../../lib/hooks";
import { isPlayableKind } from "../../domain/games";
import type { PageProps } from "../../shell/types";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, Select, Tabs, TextInput, Toggle } from "../../ui";

interface GameType {
  id: string;
  label: string;
  tone: string;
  playable: boolean;
}

/** Los diez juegos de la sección 4. Solo los de opción múltiple se pueden jugar por ahora. */
export const GAME_TYPES: GameType[] = [
  { id: "trivia", label: "Trivia", tone: "bg-sky-hint text-azul", playable: true },
  { id: "verdadero_falso", label: "Verdadero o falso", tone: "bg-verde/15 text-verde", playable: true },
  { id: "completar_espacios", label: "Completar espacios", tone: "bg-naranja/15 text-naranja", playable: true },
  { id: "ordenar_oraciones", label: "Ordenar oraciones", tone: "bg-violeta/15 text-violeta", playable: false },
  { id: "detectar_errores", label: "Detectar errores", tone: "bg-rosa/12 text-rosa", playable: true },
  { id: "jeopardy", label: "Jeopardy", tone: "bg-sky-hint text-azul", playable: false },
  { id: "memory", label: "Memory", tone: "bg-violeta/15 text-violeta", playable: false },
  { id: "ahorcado", label: "Ahorcado", tone: "bg-naranja/15 text-naranja", playable: false },
  { id: "taboo", label: "Taboo", tone: "bg-rosa/12 text-rosa", playable: false },
  { id: "escape_room", label: "Escape Room", tone: "bg-verde/15 text-verde", playable: false },
];

const typeOf = (id: string) => GAME_TYPES.find((t) => t.id === id) ?? GAME_TYPES[0];

/** Juegos guardados con filtro por tipo, favoritos y edición (sección 4.2 y pantalla 05). */
export default function JuegosPage({ navigate }: PageProps) {
  const games = useTable("games");
  const courses = useTable("courses");
  const links = useLinks("item_collections", "collection_id", "item_id");
  const [filter, setFilter] = useState<string>("todos");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [pending, setPending] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(
    () => games.rows.filter((g) => filter === "todos" || g.game_type === filter).sort((a, b) => Number(bool(b.favorite)) - Number(bool(a.favorite))),
    [games.rows, filter],
  );
  const favorites = games.rows.filter((g) => bool(g.favorite)).length;
  const itemCount = (collectionId: unknown) => {
    if (!collectionId) return 0;
    return links.get(String(collectionId))?.size ?? 0;
  };

  const duplicate = async (game: Row) => {
    try {
      await db.create("games", {
        name: `${String(game.name)} (copia)`,
        game_type: game.game_type,
        course_id: game.course_id,
        unit_id: game.unit_id,
        collection_id: game.collection_id,
        config: game.config,
        favorite: 0,
      });
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Juegos"
        subtitle={`${games.rows.length} juegos guardados · ${favorites} favoritos`}
        actions={
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setEditing("new")}>
            Nuevo juego
          </Button>
        }
      />
      <ErrorNotice message={error} />
      <div className="mb-3 overflow-x-auto scroll-thin">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[{ id: "todos", label: "Todos" }, ...GAME_TYPES.map((t) => ({ id: t.id, label: t.label, title: t.playable ? undefined : "Motor en desarrollo" }))]}
        />
      </div>

      {visible.length === 0 ? (
        <Empty>No hay juegos de este tipo. Creá uno con «Nuevo juego».</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((g) => {
            const type = typeOf(String(g.game_type));
            const playable = type.playable && isPlayableKind(String(g.game_type));
            const course = courses.rows.find((c) => c.id === g.course_id);
            const days = g.last_used_at ? Math.max(0, Math.round((Date.now() - new Date(String(g.last_used_at)).getTime()) / 86400000)) : null;
            return (
              <Card key={g.id} hover className="flex flex-col gap-3">
                <div className="flex items-start justify-between">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${type.tone}`}>
                    <Play size={15} />
                  </span>
                  <Chip>{type.label}</Chip>
                </div>
                <div>
                  <div className="font-display text-[15px] font-semibold leading-tight">{String(g.name)}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <Chip tone="blue">{itemCount(g.collection_id)} ítems</Chip>
                    {course && <Chip>{String(course.name).split("·")[1]?.trim() ?? String(course.name)}</Chip>}
                    {days !== null && <Chip tone="mist">Usado hace {days === 0 ? "hoy" : `${days} días`}</Chip>}
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label={bool(g.favorite) ? "Quitar de favoritos" : "Marcar como favorito"}
                    onClick={() => db.update("games", g.id, { favorite: toFlag(!bool(g.favorite)) }).catch((e) => setError(errorText(e)))}
                    className="grid h-7 w-7 place-items-center rounded-full text-slate-text hover:bg-mist"
                  >
                    <Star size={14} className={bool(g.favorite) ? "fill-naranja text-naranja" : ""} />
                  </button>
                  <div className="flex gap-1">
                    <Button variant="secondary" className="h-7 px-2.5" icon={<Pencil size={12} />} onClick={() => setEditing(g)}>
                      Editar
                    </Button>
                    <Button variant="ghost" className="h-7 px-2" aria-label="Duplicar" icon={<Copy size={12} />} onClick={() => duplicate(g)} />
                    <Button
                      variant="primary"
                      className="h-7 px-2.5"
                      icon={<Play size={12} />}
                      disabled={!playable}
                      title={playable ? undefined : "Este juego se completa en la capa 2"}
                      onClick={() => {
                        db.update("games", g.id, { last_used_at: new Date().toISOString() }).catch(() => undefined);
                        navigate(`modo-clase?game=${g.id}`);
                      }}
                    >
                      Jugar
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <GameEditor
          key={editing === "new" ? "new" : editing.id}
          game={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDelete={(g) => setPending(g)}
          onError={setError}
        />
      )}

      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={`«${pending ? String(pending.name) : ""}» se mueve a la papelera. Podés restaurarlo desde Configuración.`}
        confirmLabel="Mover a la papelera"
        danger
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          try {
            await db.trash("games", pending.id);
            setEditing(null);
          } catch (e) {
            setError(errorText(e));
          }
          setPending(null);
        }}
      />
    </>
  );
}

function GameEditor({ game, onClose, onDelete, onError }: { game: Row | null; onClose: () => void; onDelete: (g: Row) => void; onError: (m: string | null) => void }) {
  const courses = useTable("courses");
  const collections = useTable("collections");
  const [name, setName] = useState(game ? String(game.name) : "");
  const [type, setType] = useState(game ? String(game.game_type) : "trivia");
  const [collectionId, setCollectionId] = useState(game?.collection_id ? String(game.collection_id) : "");
  const [courseId, setCourseId] = useState(game?.course_id ? String(game.course_id) : "");
  const [favorite, setFavorite] = useState(game ? bool(game.favorite) : false);
  const config = parseJson<{ timerSecs?: number }>(game?.config, {});
  const [minutes, setMinutes] = useState(String(Math.round((config.timerSecs ?? 0) / 60)));
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim()) {
      setLocalError("Ponele un nombre al juego.");
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      const data = {
        name: name.trim(),
        game_type: type,
        collection_id: collectionId || null,
        course_id: courseId || null,
        favorite: toFlag(favorite),
        config: JSON.stringify({ timerSecs: Math.max(0, Math.round(Number(minutes) * 60)) || 0 }),
      };
      if (game) await db.update("games", game.id, data);
      else await db.create("games", data);
      onClose();
    } catch (e) {
      setLocalError(errorText(e));
    } finally {
      setSaving(false);
    }
    onError(null);
  };

  return (
    <Modal
      open
      title={game ? "Editar juego" : "Nuevo juego"}
      onClose={onClose}
      footer={
        <>
          {game && (
            <Button variant="danger" icon={<Trash2 size={13} />} onClick={() => onDelete(game)}>
              Eliminar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save} disabled={saving}>
            Guardar
          </Button>
        </>
      }
    >
      <ErrorNotice message={localError} />
      <Field label="Nombre">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Trivia · Present Perfect" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo de juego">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {GAME_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
                {t.playable ? "" : " (en desarrollo)"}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Colección de ítems">
          <Select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">Sin colección</option>
            {collections.rows.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Curso">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Sin curso</option>
            {courses.rows
              .filter((c) => !bool(c.archived))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {String(c.name)}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Tiempo total (minutos, 0 = sin límite)">
          <TextInput type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      <div className="flex items-center justify-between text-[12px]">
        Marcar como favorito
        <Toggle checked={favorite} onChange={setFavorite} label="Marcar como favorito" />
      </div>
    </Modal>
  );
}
