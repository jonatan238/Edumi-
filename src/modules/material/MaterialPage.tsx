import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";
import { pickTextFile, saveTextFile } from "../../lib/files";
import { saveDocx, sheetDocument } from "../../lib/docx";
import { buildExport, parseExport, parseItemsCsv, type ValidItem } from "../../domain/exchange";
import { ACTIVITY_LABELS, buildSheet, type ActivityKind } from "../../domain/compositor";
import { FileText, Plus, Trash2 } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { bool, toFlag, parseJson } from "../../lib/format";
import { useLinks, useRecordDraft, useTable } from "../../lib/hooks";
import { ITEM_FIELDS, ITEM_TYPES, ITEM_TYPE_LABELS, LEVELS, DIFFICULTIES, validateItemData, type ItemType } from "../../domain/items";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, SaveBadge, Select, Tabs, TextArea, TextInput, Toggle } from "../../ui";

type TypeFilter = "todos" | ItemType;

/** Material didáctico: colecciones e ítems compartidos (sección 5.4 y 9). */
export default function MaterialPage() {
  const collections = useTable("collections");
  const items = useTable("items");
  const itemCollections = useLinks("item_collections", "item_id", "collection_id");
  const courses = useTable("courses");
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("todos");
  const [newCollection, setNewCollection] = useState(false);
  const [newItemOpen, setNewItemOpen] = useState(false);
  const [pending, setPending] = useState<{ kind: "item" | "collection"; row: Row } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [kind, setKind] = useState<ActivityKind>("completar");
  const [count, setCount] = useState(10);
  const [courseId, setCourseId] = useState("");

  const currentCollection = collections.rows.find((c) => c.id === collectionId) ?? collections.rows[0];
  const currentCollectionId = currentCollection?.id ?? null;

  const inCollection = useMemo(
    () => items.rows.filter((it) => currentCollectionId && (itemCollections.get(it.id)?.has(currentCollectionId) ?? false)),
    [items.rows, itemCollections, currentCollectionId],
  );
  const shown = inCollection.filter((it) => typeFilter === "todos" || it.item_type === typeFilter);
  const item = items.rows.find((it) => it.id === itemId);

  const validItemsOf = (): ValidItem[] =>
    inCollection.map((it) => ({
      item_type: it.item_type as ValidItem["item_type"],
      language: String(it.language ?? "en"),
      level: String(it.level ?? ""),
      difficulty: String(it.difficulty ?? ""),
      data: parseJson<Record<string, unknown>>(it.data, {}),
    }));

  const importItems = async () => {
    setError(null);
    setReport(null);
    if (!currentCollectionId) return setError("Primero elegí o creá una colección.");
    try {
      const file = await pickTextFile(["csv"]);
      if (!file) return;
      const result = parseItemsCsv(file.text);
      for (const v of result.valid) {
        const row = await db.create("items", { item_type: v.item_type, language: v.language, level: v.level, difficulty: v.difficulty, data: JSON.stringify(v.data) });
        await db.setLinks("item_collections", row.id, [currentCollectionId]);
      }
      setReport(`Importados: ${result.valid.length} ítems. Con error (no se guardaron): ${result.errors.length}${result.errors.length ? ` · primer error en la línea ${result.errors[0].line}: ${result.errors[0].message}` : ""}`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const exportCollection = async () => {
    setError(null);
    if (!currentCollection) return;
    try {
      const body = buildExport({ name: String(currentCollection.name), description: String(currentCollection.description ?? "") }, validItemsOf());
      const path = await saveTextFile(`${String(currentCollection.name)}.json`, "json", JSON.stringify(body, null, 2));
      if (path) setReport(`Colección exportada (${body.items.length} ítems).`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const importCollection = async () => {
    setError(null);
    setReport(null);
    try {
      const file = await pickTextFile(["json"]);
      if (!file) return;
      const parsed = parseExport(file.text);
      const created = await db.create("collections", { name: parsed.collection.name, description: parsed.collection.description });
      for (const v of parsed.items) {
        const row = await db.create("items", { item_type: v.item_type, language: v.language, level: v.level, difficulty: v.difficulty, data: JSON.stringify(v.data) });
        await db.setLinks("item_collections", row.id, [created.id]);
      }
      setCollectionId(created.id);
      setReport(`Colección importada: ${parsed.items.length} ítems.`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const sheet = currentCollection
    ? buildSheet({ title: String(currentCollection.name), kind, count, items: validItemsOf().map((v) => ({ item_type: v.item_type, data: v.data })) })
    : null;
  const courseName = String(courses.rows.find((c) => c.id === courseId)?.name ?? "");

  const createCollection = async (name: string) => {
    try {
      const row = await db.create("collections", { name });
      setCollectionId(row.id);
      setNewCollection(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const createItem = async (type: ItemType) => {
    try {
      const row = await db.create("items", { item_type: type, language: "en", data: JSON.stringify(emptyData(type)) });
      if (currentCollectionId) await db.setLinks("item_collections", row.id, [currentCollectionId]);
      setItemId(row.id);
      setNewItemOpen(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      if (pending.kind === "item") {
        await db.trash("items", pending.row.id);
        if (itemId === pending.row.id) setItemId(null);
      } else {
        await db.trash("collections", pending.row.id);
        setCollectionId(null);
      }
    } catch (e) {
      setError(errorText(e));
    }
    setPending(null);
  };

  return (
    <>
      <PageHeader
        title="Material didáctico"
        subtitle="Contenido reutilizable en juegos, ruleta y hojas imprimibles. Cargalo una vez y usalo en varios lugares."
        actions={
          <>
            <Button variant="secondary" icon={<Upload size={13} />} onClick={importItems} disabled={!currentCollectionId}>
              Importar CSV
            </Button>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setNewItemOpen(true)} disabled={!currentCollectionId}>
              Nuevo ítem
            </Button>
          </>
        }
      />
      <ErrorNotice message={error} />
      {report && <p className="mb-3 rounded-xl bg-verde/10 px-3 py-2 text-[12px] text-verde">{report}</p>}

      <div className="mt-3 grid gap-4 xl:grid-cols-[210px_1fr_290px]">
        <Card className="space-y-2 p-4">
          <div className="section-label px-2 pb-2">Colecciones</div>
          {collections.rows.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCollectionId(c.id)}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm transition ${
                c.id === currentCollectionId ? "bg-sky-hint font-semibold" : "hover:bg-white/70"
              }`}
            >
              <span className="truncate">{String(c.name)}</span>
              <span className="text-xs text-slate-text">{itemCount(c.id, items.rows, itemCollections)}</span>
            </button>
          ))}
          {newCollection ? (
            <NewCollectionInput onCreate={createCollection} onCancel={() => setNewCollection(false)} />
          ) : (
            <button type="button" onClick={() => setNewCollection(true)} className="w-full rounded-2xl border border-dashed border-silver px-3 py-2.5 text-sm text-slate-text hover:bg-white/60">
              + Nueva colección
            </button>
          )}
          {currentCollection && (
            <button
              type="button"
              onClick={() => setPending({ kind: "collection", row: currentCollection })}
              className="mt-3 flex w-full items-center gap-2 px-3 text-xs text-rosa hover:underline"
            >
              <Trash2 size={12} /> Eliminar colección
            </button>
          )}
        </Card>

        <Card className="p-5">
          {!currentCollection ? (
            <Empty>Creá una colección para empezar a cargar contenido.</Empty>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-xl font-semibold">{String(currentCollection.name)}</div>
                  <div className="text-xs text-slate-text">{inCollection.length} ítems</div>
                </div>
                <Tabs<TypeFilter>
                  value={typeFilter}
                  onChange={setTypeFilter}
                  items={[{ id: "todos", label: "Todos" }, ...ITEM_TYPES.map((t) => ({ id: t as TypeFilter, label: ITEM_TYPE_LABELS[t] }))]}
                />
              </div>
              {shown.length === 0 ? (
                <Empty>No hay ítems de este tipo en la colección.</Empty>
              ) : (
                <ul className="space-y-2">
                  {shown.map((it) => {
                    const data = parseJson<Record<string, unknown>>(it.data, {});
                    const main = String(data.enunciado ?? data.texto ?? data.elemento_a ?? data.respuesta_correcta ?? "(sin texto)");
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => setItemId(it.id)}
                          className={`flex w-full items-center gap-3 rounded-2xl bg-white/75 px-4 py-3 text-left transition hover:bg-white ${
                            it.id === itemId ? "ring-2 ring-azul/40" : ""
                          }`}
                        >
                          <Chip tone="mist">{ITEM_TYPE_LABELS[it.item_type as ItemType] ?? String(it.item_type)}</Chip>
                          <span className="min-w-0 flex-1 truncate text-sm">{main}</span>
                          {bool(it.favorite) && <span className="text-xs text-naranja">★</span>}
                          <span className="text-xs text-slate-text">{String(it.level || "")}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" icon={<Download size={13} />} onClick={exportCollection}>
                  Exportar JSON
                </Button>
                <Button variant="secondary" icon={<Upload size={13} />} onClick={importCollection}>
                  Importar JSON
                </Button>
              </div>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="section-label">Compositor de hojas</div>
            <Field label="Tipo de actividad">
              <Select value={kind} onChange={(e) => setKind(e.target.value as ActivityKind)}>
                {(Object.keys(ACTIVITY_LABELS) as ActivityKind[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTIVITY_LABELS[k]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Cantidad">
                <TextInput type="number" min={1} max={50} value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))} />
              </Field>
              <Field label="Curso">
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">Sin curso</option>
                  {courses.rows.map((c) => (
                    <option key={c.id} value={c.id}>
                      {String(c.name)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {sheet && sheet.exercises.length > 0 ? (
              <div id="print-sheet" className="max-h-72 overflow-y-auto rounded-xl bg-white p-4 text-[12px] leading-relaxed text-tinta scroll-thin">
                <div className="font-display text-base font-semibold">{sheet.title}</div>
                {courseName && <div className="text-[12px] text-slate-text">{courseName}</div>}
                <p className="my-2 italic text-slate-text">{sheet.instructions}</p>
                <ol className="space-y-2">
                  {sheet.exercises.map((e, i) => (
                    <li key={i} className="whitespace-pre-line">{e.replace(/^d+.s/, "")}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="text-[12px] text-slate-text">No hay ítems de este tipo en la colección. Cambiá el tipo o agregá ítems.</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" disabled={!sheet || sheet.exercises.length === 0} onClick={() => window.print()}>
                Imprimir / PDF
              </Button>
              <Button variant="secondary" disabled={!sheet || sheet.exercises.length === 0} onClick={() => sheet && void saveDocx(sheet.title || "hoja-de-ejercicios", sheetDocument(sheet)).catch((e) => setError(errorText(e)))}>
                Exportar DOCX
              </Button>
            </div>
          </Card>
          {item ? (
            <ItemEditor
              key={item.id}
              item={item}
              collectionIds={[...(itemCollections.get(item.id) ?? [])]}
              collections={collections.rows}
              courses={courses.rows}
              onAskDelete={() => setPending({ kind: "item", row: item })}
              onError={setError}
            />
          ) : (
            <Card>
              <Empty>Elegí un ítem para editarlo, o creá uno nuevo.</Empty>
            </Card>
          )}
        </div>
      </div>

      <Modal open={newItemOpen} title="Nuevo ítem" onClose={() => setNewItemOpen(false)}>
        <p className="text-sm text-slate-text">El tipo define los campos. Se guarda una sola vez y lo pueden usar juegos, ruleta y materiales.</p>
        <div className="grid grid-cols-2 gap-2">
          {ITEM_TYPES.map((t) => (
            <button key={t} type="button" onClick={() => createItem(t)} className="rounded-2xl bg-white/75 px-4 py-3 text-left text-sm font-medium hover:bg-white">
              {ITEM_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={
          pending?.kind === "collection"
            ? `«${String(pending.row.name)}» se mueve a la papelera. Los ítems quedan guardados.`
            : "El ítem se mueve a la papelera. Si está en un juego, la papelera no lo eliminará hasta que lo quites de la colección."
        }
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

function itemCount(collectionId: string, items: Row[], links: Map<string, Set<string>>) {
  return items.filter((it) => links.get(it.id)?.has(collectionId)).length;
}

/** Datos iniciales de un ítem nuevo: textos de ejemplo para que pase la validación y la docente los reemplace. */
function emptyData(type: ItemType): Record<string, unknown> {
  const samples: Record<ItemType, Record<string, unknown>> = {
    pregunta: { enunciado: "Nueva pregunta", respuesta_correcta: "Respuesta correcta", opciones_incorrectas: [], explicacion: "" },
    afirmacion: { texto: "Nueva afirmación", valor: true, explicacion: "" },
    oracion: { texto: "Nueva oración", explicacion: "" },
    par: { elemento_a: "Término", elemento_b: "Definición", tipo_relacion: "definicion" },
    palabra: { texto: "Nueva palabra", pista: "", definicion: "", traduccion: "", terminos_prohibidos: "" },
  };
  return samples[type];
}

function NewCollectionInput({ onCreate, onCancel }: { onCreate: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  return (
    <div className="space-y-2">
      <TextInput autoFocus placeholder="Nombre de la colección" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && onCreate(name.trim())} />
      <div className="flex gap-2">
        <Button variant="primary" className="h-9 flex-1" disabled={!name.trim()} onClick={() => onCreate(name.trim())}>
          Crear
        </Button>
        <Button variant="ghost" className="h-9" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function ItemEditor({
  item,
  collectionIds,
  collections,
  courses,
  onAskDelete,
  onError,
}: {
  item: Row;
  collectionIds: string[];
  collections: Row[];
  courses: Row[];
  onAskDelete: () => void;
  onError: (message: string | null) => void;
}) {
  const { draft, set, status, error } = useRecordDraft("items", item);
  const d = draft ?? item;
  const type = String(d.item_type) as ItemType;
  const data = parseJson<Record<string, unknown>>(d.data, {});
  const problems = validateItemData(type, data);

  const setField = (key: string, value: unknown) => {
    const next = { ...data, [key]: value };
    set("data", next);
  };

  const toggleCollection = async (id: string, on: boolean) => {
    const next = on ? [...collectionIds, id] : collectionIds.filter((c) => c !== id);
    try {
      await db.setLinks("item_collections", item.id, next);
    } catch (e) {
      onError(errorText(e));
    }
  };

  return (
    <Card className="sticky top-28 max-h-[calc(100vh-9rem)] space-y-4 overflow-y-auto scroll-thin self-start">
      <div className="flex items-center justify-between gap-2">
        <div className="section-label">{ITEM_TYPE_LABELS[type]}</div>
        <SaveBadge status={status} error={error} />
      </div>

      {ITEM_FIELDS[type].map((f) => {
        const value = data[f.key];
        const text = Array.isArray(value) ? value.join("\n") : typeof value === "boolean" ? String(value) : String(value ?? "");
        if (type === "afirmacion" && f.key === "valor") return null;
        return (
          <Field key={f.key} label={f.label} hint={f.hint}>
            {f.multiline ? (
              <TextArea value={text} onChange={(e) => setField(f.key, f.key === "opciones_incorrectas" ? e.target.value.split("\n") : e.target.value)} />
            ) : (
              <TextInput value={text} onChange={(e) => setField(f.key, e.target.value)} />
            )}
          </Field>
        );
      })}
      {type === "afirmacion" && (
        <Field label="Valor">
          <Select value={data.valor === false ? "falso" : "verdadero"} onChange={(e) => setField("valor", e.target.value === "verdadero")}>
            <option value="verdadero">Verdadero</option>
            <option value="falso">Falso</option>
          </Select>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Idioma">
          <Select value={String(d.language ?? "en")} onChange={(e) => set("language", e.target.value)}>
            <option value="en">Inglés</option>
            <option value="es">Español</option>
          </Select>
        </Field>
        <Field label="Nivel">
          <Select value={String(d.level ?? "")} onChange={(e) => set("level", e.target.value)}>
            <option value="">Sin nivel</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dificultad">
          <Select value={String(d.difficulty ?? "")} onChange={(e) => set("difficulty", e.target.value)}>
            <option value="">Sin dificultad</option>
            {DIFFICULTIES.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Curso">
          <Select value={String(d.course_id ?? "")} onChange={(e) => set("course_id", e.target.value || null)}>
            <option value="">Sin curso</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Fuente">
        <TextInput value={String(d.source ?? "")} onChange={(e) => set("source", e.target.value)} />
      </Field>

      <div>
        <div className="section-label mb-2">Colecciones</div>
        <div className="flex flex-wrap gap-2">
          {collections.map((c) => {
            const on = collectionIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCollection(c.id, !on)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${on ? "bg-sky-hint text-tinta" : "bg-white/80 text-slate-text"}`}
              >
                {String(c.name)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm">Favorito</span>
        <Toggle checked={bool(d.favorite)} onChange={(v) => set("favorite", toFlag(v))} label="Favorito" />
      </div>

      {problems.length > 0 && (
        <div className="rounded-2xl bg-naranja/10 px-4 py-3 text-xs text-naranja">{problems.join(" ")}</div>
      )}
      <ErrorNotice message={error} />
      <div className="flex justify-between pt-2">
        <span className="flex items-center gap-1 text-xs text-slate-text">
          <FileText size={13} /> Los cambios se guardan solos.
        </span>
        <Button variant="danger" className="h-9" icon={<Trash2 size={14} />} onClick={onAskDelete}>
          Eliminar
        </Button>
      </div>
    </Card>
  );
}
