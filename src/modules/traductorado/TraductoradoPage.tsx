import { useMemo, useState } from "react";
import { BookA, Download, Plus, Star, Trash2, Upload } from "lucide-react";
import { parseCsv, toCsv } from "../../domain/csv";
import { pickTextFile, saveTextFile } from "../../lib/files";
import { db, errorText, type Row } from "../../lib/db";
import { bool, toFlag } from "../../lib/format";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { countText } from "../../domain/text";
import { ia, type RespuestaIA } from "../../lib/ia";
import { BotonCopiar } from "../asistente/AsistentePage";
import { compareWords, type Piece } from "../../domain/comparador";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, SaveBadge, Tabs, TextArea, TextInput, Toggle } from "../../ui";
import type { PageProps } from "../../shell/types";
import DiccionarioTab from "./DiccionarioTab";

type Tab = "espacio" | "diccionario" | "comparador" | "glosario" | "contador";

/** Traductorado: espacio de trabajo, glosario personal y contador local (sección 6). */
export default function TraductoradoPage(_props: PageProps) {
  const [tab, setTab] = useState<Tab>("espacio");
  return (
    <>
      <PageHeader title="Traductorado" subtitle="Espacio de trabajo · Inglés → Español. Pegá un texto para traducirlo; las palabras del glosario se marcan solas." />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { id: "espacio", label: "Espacio de trabajo" },
          { id: "diccionario", label: "Diccionario" },
          { id: "comparador", label: "Comparador" },
          { id: "glosario", label: "Glosario" },
          { id: "contador", label: "Contador" },
        ]}
      />
      <div className="mt-6">
        {tab === "espacio" && <WorkSpace />}
        {tab === "diccionario" && <DiccionarioTab />}
        {tab === "comparador" && <Comparator />}
        {tab === "glosario" && <Glossary />}
        {tab === "contador" && <Counter />}
      </div>
    </>
  );
}

function WorkSpace() {
  const [original, setOriginal] = useState("");
  const [translation, setTranslation] = useState("");
  const count = useMemo(() => countText(original), [original]);
  const glossary = useTable("glossary_entries");
  // Términos del glosario que aparecen en el texto original (palabra completa, sin distinguir mayúsculas).
  const found = useMemo(() => {
    if (!original.trim()) return [];
    return glossary.rows.filter((e) => {
      const term = String(e.term ?? "").trim();
      if (!term) return false;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, "iu").test(original);
    });
  }, [original, glossary.rows]);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr_300px]">
      <Card className="flex min-h-[460px] flex-col">
        <div className="mb-3 flex items-center justify-between">
          <span className="section-label">Inglés · original</span>
          <Chip tone="blue">EN</Chip>
        </div>
        <TextArea className="flex-1 border-0 bg-transparent px-0 focus:ring-0" value={original} onChange={(e) => setOriginal(e.target.value)} placeholder="Pegá o escribí el texto en inglés…" />
        <div className="mt-3 text-xs text-slate-text">
          {count.words} palabras · {count.charsWithSpaces} caracteres · {count.paragraphs} párrafos
        </div>
      </Card>
      <Card className="flex min-h-[460px] flex-col">
        <div className="mb-3 flex items-center justify-between">
          <span className="section-label">Español · traducción</span>
          <Chip tone="blue">ES</Chip>
        </div>
        <TextArea className="flex-1 border-0 bg-transparent px-0 focus:ring-0" value={translation} onChange={(e) => setTranslation(e.target.value)} placeholder="Tu traducción…" />
      </Card>
      <Card className="space-y-4">
        <div>
          <div className="section-label mb-2">Términos del glosario en el texto · {found.length}</div>
          {found.length === 0 ? (
            <p className="text-xs text-slate-text">Pegá un texto en inglés: si aparece un término de tu glosario, se muestra acá.</p>
          ) : (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto scroll-thin">
              {found.map((e) => (
                <li key={e.id} className="rounded-xl bg-white/80 px-3 py-2 text-xs">
                  <span className="font-semibold">{String(e.term)}</span>
                  <span className="text-slate-text"> → {String(e.equivalent)}</span>
                  {String(e.notes ?? "") !== "" && <div className="text-xs text-slate-text">{String(e.notes)}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <AccionesIA texto={original} onUsarComoTraduccion={setTranslation} />
      </Card>
    </div>
  );
}

const GLOSSARY_HEADERS = ["term", "equivalent", "topic", "notes", "definition"];

const ACCIONES: { id: string; etiqueta: string; instruccion: string }[] = [
  { id: "traducir", etiqueta: "Traducir", instruccion: "Traducí este texto al español rioplatense, manteniendo el mismo significado. Devolvé solo la traducción." },
  { id: "corregir", etiqueta: "Corregir", instruccion: "Corregí los errores de gramática y ortografía de este texto en inglés. Devolvé solo el texto corregido." },
  { id: "explicar", etiqueta: "Explicar", instruccion: "Explicá en español, en 3 a 5 frases, el significado y la gramática de este texto en inglés." },
  { id: "registro", etiqueta: "Registro", instruccion: "Indicá si el registro de este texto en inglés es formal, informal o neutro, en español, y sugerí una versión más formal en inglés." },
  { id: "falsos", etiqueta: "Falsos amigos", instruccion: "Identificá los falsos amigos entre inglés y español que aparecen en este texto y explicá cada uno en español." },
  { id: "terminologia", etiqueta: "Terminología", instruccion: "Listá los términos técnicos o clave de este texto con su equivalente en español." },
];

/** Acciones de IA sobre el texto en inglés. Devuelven una sugerencia que la docente decide si usar. */
function AccionesIA({ texto, onUsarComoTraduccion }: { texto: string; onUsarComoTraduccion: (t: string) => void }) {
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ accion: string; respuesta: RespuestaIA } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = async (accion: { id: string; etiqueta: string; instruccion: string }) => {
    setOcupada(accion.id);
    setError(null);
    setResultado(null);
    try {
      const respuesta = await ia.generate(texto, accion.instruccion);
      setResultado({ accion: accion.etiqueta, respuesta });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setOcupada(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="section-label">Acciones sobre el texto</div>
      <div className="flex flex-wrap gap-2">
        {ACCIONES.map((a) => (
          <Button
            key={a.id}
            variant="secondary"
            className="h-9 px-3 text-xs"
            disabled={ocupada !== null || texto.trim() === ""}
            onClick={() => ejecutar(a)}
            title={texto.trim() === "" ? "Pegá un texto en inglés primero" : undefined}
          >
            {ocupada === a.id ? "Pensando…" : a.etiqueta}
          </Button>
        ))}
      </div>
      <ErrorNotice message={error} />
      {resultado && (
        <div className="space-y-2 rounded-2xl bg-white/80 p-3">
          <div className="text-xs font-semibold text-slate-text">Sugerencia · {resultado.accion}</div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-tinta select-text">{resultado.respuesta.texto}</div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-text">Revisala antes de usarla. Nada se aplica solo.</span>
            <div className="flex items-center gap-1">
              <BotonCopiar texto={resultado.respuesta.texto} />
              {resultado.accion === "Traducir" && (
                <Button variant="secondary" className="h-8 px-3 text-xs" onClick={() => onUsarComoTraduccion(resultado.respuesta.texto)}>
                  Usar como traducción
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Glossary() {
  const entries = useTable("glossary_entries");
  const [query, setQuery] = useState("");
  const [report, setReport] = useState<string | null>(null);

  const importCsv = async () => {
    setError(null);
    setReport(null);
    try {
      const file = await pickTextFile(["csv"]);
      if (!file) return;
      const table = parseCsv(file.text);
      if (!table.headers.includes("term") || !table.headers.includes("equivalent")) {
        throw new Error("El CSV necesita las columnas term y equivalent (las demás son opcionales).");
      }
      let added = 0;
      let skipped = 0;
      for (const row of table.rows) {
        if (!row.term?.trim() || !row.equivalent?.trim()) {
          skipped++;
          continue;
        }
        await db.create("glossary_entries", {
          term: row.term.trim(),
          equivalent: row.equivalent.trim(),
          topic: row.topic ?? "",
          notes: row.notes ?? "",
          definition: row.definition ?? "",
          language_pair: "en-es",
        });
        added++;
      }
      setReport(`Importados: ${added} términos. Omitidos por falta de término o equivalencia: ${skipped}.`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const exportCsv = async () => {
    setError(null);
    try {
      const path = await saveTextFile("glosario.csv", "csv", toCsv(GLOSSARY_HEADERS, entries.rows));
      if (path) setReport(`Glosario exportado (${entries.rows.length} términos).`);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const list = entries.rows
    .filter((e) => !q || `${e.term} ${e.equivalent}`.toLowerCase().includes(q))
    .sort((a, b) => String(a.term).localeCompare(String(b.term), "en"));
  const selected = entries.rows.find((e) => e.id === selectedId);

  const createEntry = async (term: string, equivalent: string) => {
    try {
      const row = await db.create("glossary_entries", { term, equivalent, language_pair: "en-es" });
      setSelectedId(row.id);
      setCreating(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      await db.trash("glossary_entries", pending.id);
      setSelectedId(null);
    } catch (e) {
      setError(errorText(e));
    }
    setPending(null);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Card className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="h-9 px-3 text-xs" icon={<Upload size={13} />} onClick={importCsv}>
            Importar CSV
          </Button>
          <Button variant="secondary" className="h-9 px-3 text-xs" icon={<Download size={13} />} onClick={exportCsv} disabled={entries.rows.length === 0}>
            Exportar CSV
          </Button>
        </div>
        {report && <p className="text-xs text-verde-texto">{report}</p>}
        <div className="flex gap-2">
          <TextInput placeholder="Buscar término o equivalencia…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Button variant="primary" className="h-10 px-3" icon={<Plus size={16} />} onClick={() => setCreating(true)} aria-label="Nuevo término" />
        </div>
        {list.length === 0 ? (
          <Empty>{entries.rows.length === 0 ? "El glosario está vacío. Agregá tu primer término." : "No hay términos que coincidan."}</Empty>
        ) : (
          <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto scroll-thin">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(e.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-left text-sm transition ${
                    e.id === selectedId ? "bg-sky-hint" : "bg-white/70 hover:bg-white"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{String(e.term)}</span>
                    <span className="block truncate text-xs text-slate-text">{String(e.equivalent)}</span>
                  </span>
                  {bool(e.favorite) && <Star size={14} className="shrink-0 text-azul-texto" fill="currentColor" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {selected ? (
        <GlossaryEditor key={selected.id} entry={selected} onAskDelete={() => setPending(selected)} />
      ) : (
        <Card>
          <Empty>Elegí un término para editarlo.</Empty>
        </Card>
      )}

      <NewTermModal open={creating} onClose={() => setCreating(false)} onCreate={createEntry} />
      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={`«${pending ? String(pending.term) : ""}» se mueve a la papelera.`}
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
      <ErrorNotice message={error} />
    </div>
  );
}

function NewTermModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (term: string, equivalent: string) => void }) {
  const [term, setTerm] = useState("");
  const [equivalent, setEquivalent] = useState("");
  return (
    <Modal
      open={open}
      title="Nuevo término"
      onClose={onClose}
      footer={
        <Button variant="primary" disabled={!term.trim() || !equivalent.trim()} onClick={() => onCreate(term.trim(), equivalent.trim())}>
          Crear término
        </Button>
      }
    >
      <Field label="Término">
        <TextInput autoFocus value={term} onChange={(e) => setTerm(e.target.value)} placeholder="shall" />
      </Field>
      <Field label="Equivalencia">
        <TextInput value={equivalent} onChange={(e) => setEquivalent(e.target.value)} placeholder="deberá" />
      </Field>
    </Modal>
  );
}

function GlossaryEditor({ entry, onAskDelete }: { entry: Row; onAskDelete: () => void }) {
  const { draft, set, status, error } = useRecordDraft("glossary_entries", entry);
  const d = draft ?? entry;
  return (
    <Card className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-text">
          <BookA size={16} /> <span className="section-label">Término del glosario</span>
        </div>
        <SaveBadge status={status} error={error} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Término">
          <TextInput value={String(d.term ?? "")} onChange={(e) => set("term", e.target.value)} />
        </Field>
        <Field label="Equivalencia">
          <TextInput value={String(d.equivalent ?? "")} onChange={(e) => set("equivalent", e.target.value)} />
        </Field>
        <Field label="Área temática">
          <TextInput value={String(d.topic ?? "")} onChange={(e) => set("topic", e.target.value)} />
        </Field>
        <Field label="Fuente">
          <TextInput value={String(d.source ?? "")} onChange={(e) => set("source", e.target.value)} />
        </Field>
      </div>
      <Field label="Definición">
        <TextArea value={String(d.definition ?? "")} onChange={(e) => set("definition", e.target.value)} />
      </Field>
      <Field label="Contexto y ejemplos">
        <TextArea value={String(d.examples ?? "")} onChange={(e) => set("examples", e.target.value)} />
      </Field>
      <Field label="Observaciones">
        <TextArea value={String(d.notes ?? "")} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm">
          Favorito <Toggle checked={bool(d.favorite)} onChange={(v) => set("favorite", toFlag(v))} label="Favorito" />
        </span>
        <Button variant="danger" className="h-9" icon={<Trash2 size={14} />} onClick={onAskDelete}>
          Eliminar
        </Button>
      </div>
      <ErrorNotice message={error} />
    </Card>
  );
}

function Counter() {
  const [text, setText] = useState("");
  const c = countText(text);
  const stats = [
    { label: "Palabras", value: c.words },
    { label: "Caracteres con espacios", value: c.charsWithSpaces },
    { label: "Caracteres sin espacios", value: c.charsWithoutSpaces },
    { label: "Párrafos", value: c.paragraphs },
    { label: "Oraciones", value: c.sentences },
  ];
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <Card className="min-h-[420px]">
        <TextArea className="min-h-[360px] border-0 bg-transparent px-0 focus:ring-0" value={text} onChange={(e) => setText(e.target.value)} placeholder="Pegá el texto para contarlo. Funciona sin conexión." />
      </Card>
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="glass p-4">
            <div className="font-display text-2xl font-semibold tabular-nums">{s.value}</div>
            <div className="mt-1 text-xs text-slate-text">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Comparador: dos traducciones del mismo texto, con las diferencias marcadas palabra por palabra. */
function Comparator() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const result = useMemo(() => (a.trim() || b.trim() ? compareWords(a, b) : { left: [], right: [] }), [a, b]);

  return (
    <div className="space-y-4">
      <Card className="space-y-2 p-4 text-sm text-slate-text">
        <p>Pegá dos traducciones del mismo texto para ver en qué se diferencian, palabra por palabra.</p>
        <p>
          <mark className="rounded bg-rosa/20 px-1 text-tinta">Rosa</mark> = aparece solo en la traducción A ·{" "}
          <mark className="rounded bg-azul/20 px-1 text-tinta">Azul</mark> = aparece solo en la traducción B.
        </p>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3 p-4">
          <Field label="Traducción A">
            <TextArea rows={6} value={a} onChange={(e) => setA(e.target.value)} placeholder="Pegá la primera traducción" />
          </Field>
          <div className="min-h-24 rounded-xl bg-white/80 p-3 text-sm leading-relaxed">{result && renderPieces(result.left, "rosa")}</div>
        </Card>
        <Card className="space-y-3 p-4">
          <Field label="Traducción B">
            <TextArea rows={6} value={b} onChange={(e) => setB(e.target.value)} placeholder="Pegá la segunda traducción" />
          </Field>
          <div className="min-h-24 rounded-xl bg-white/80 p-3 text-sm leading-relaxed">{result && renderPieces(result.right, "azul")}</div>
        </Card>
      </div>
      {result === null && (
        <ErrorNotice message="Los textos son demasiado largos para comparar. El límite es de 1500 palabras por traducción." />
      )}
    </div>
  );
}

function renderPieces(pieces: Piece[], tone: "rosa" | "azul") {
  return pieces.map((piece, index) =>
    piece.mark === "same" ? (
      <span key={index}>{piece.text} </span>
    ) : (
      <mark key={index} className={`rounded px-0.5 text-tinta ${tone === "rosa" ? "bg-rosa/20" : "bg-azul/20"}`}>
        {piece.text}{" "}
      </mark>
    ),
  );
}
