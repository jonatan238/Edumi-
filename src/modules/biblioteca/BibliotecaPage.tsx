import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, FileText, Link2, Plus, Star, Trash2 } from "lucide-react";
import { importManagedFile, openResource, pickAnyFilePath } from "../../lib/files";
import { db, errorText, pathExists, type Row } from "../../lib/db";
import { bool, toFlag } from "../../lib/format";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, SaveBadge, Select, Tabs, TextArea, TextInput, Toggle } from "../../ui";
import type { PageProps } from "../../shell/types";

const KIND_TONE: Record<string, string> = { PDF: "bg-rosa text-white", DOCX: "bg-azul text-white", PPTX: "bg-naranja text-white", MP3: "bg-violeta text-white", JPG: "bg-verde text-white" };

function kindFromPath(path: string): string {
  const ext = path.split(".").pop() ?? "";
  return ext && ext !== path ? ext.toUpperCase() : "";
}

/** Biblioteca: referencias a archivos externos. Los archivos administrados llegan en la capa 2 (sección 7.1). */
export default function BibliotecaPage(_props: PageProps) {
  const resources = useTable("resources");
  const [query, setQuery] = useState("");
  const [modality, setModality] = useState<"todos" | "externa" | "administrada">("todos");
  const [folder, setFolder] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);

  const folders = useMemo(() => [...new Set(resources.rows.map((r) => String(r.folder ?? "")).filter(Boolean))].sort(), [resources.rows]);

  // Verifica si las referencias externas siguen en su ruta.
  useEffect(() => {
    let alive = true;
    (async () => {
      const result: Record<string, boolean> = {};
      for (const r of resources.rows) {
        if (r.modality === "externa") {
          try {
            result[r.id] = !(await pathExists(String(r.path)));
          } catch {
            result[r.id] = true;
          }
        }
      }
      if (alive) setMissing(result);
    })();
    return () => {
      alive = false;
    };
  }, [resources.rows]);

  const shown = resources.rows
    .filter((r) => (modality === "todos" || r.modality === modality))
    .filter((r) => folder === null || r.folder === folder)
    .filter((r) => !query.trim() || `${r.name} ${r.notes} ${r.kind}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  const selected = resources.rows.find((r) => r.id === selectedId);

  const importFile = async () => {
    setError(null);
    try {
      const source = await pickAnyFilePath();
      if (!source) return;
      const managed = await importManagedFile(source);
      const name = source.split(/[\/]/).pop() ?? "Archivo";
      const row = await db.create("resources", {
        name: name.replace(/.[^.]+$/, ""),
        path: managed,
        modality: "administrada",
        kind: kindFromPath(name),
        folder: "",
      });
      setSelectedId(row.id);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const createResource = async (name: string, path: string, folderName: string) => {
    try {
      const row = await db.create("resources", { name, path, modality: "externa", kind: kindFromPath(path), folder: folderName });
      setSelectedId(row.id);
      setAdding(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      await db.trash("resources", pending.id);
      setSelectedId(null);
    } catch (e) {
      setError(errorText(e));
    }
    setPending(null);
  };

  return (
    <>
      <PageHeader
        title="Biblioteca"
        subtitle={`${resources.rows.length} recursos · archivos y enlaces de la clase, para abrir desde Edumi`}
        actions={
          <>
            <Button variant="secondary" icon={<Link2 size={13} />} onClick={importFile}>
              Importar archivo
            </Button>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
              Agregar referencia
            </Button>
          </>
        }
      />
      <ErrorNotice message={error} />

      <div className="mt-4 grid gap-6 xl:grid-cols-[220px_1fr_360px]">
        <Card className="space-y-2 p-4">
          <div className="section-label px-2 pb-2">Carpetas</div>
          <button type="button" onClick={() => setFolder(null)} className={`w-full rounded-2xl px-3 py-2 text-left text-sm ${folder === null ? "bg-sky-hint font-semibold" : "hover:bg-white/70"}`}>
            Todas
          </button>
          {folders.map((f) => (
            <button key={f} type="button" onClick={() => setFolder(f)} className={`w-full rounded-2xl px-3 py-2 text-left text-sm ${folder === f ? "bg-sky-hint font-semibold" : "hover:bg-white/70"}`}>
              {f}
            </button>
          ))}
          <div className="pt-4">
            <Tabs
              value={modality}
              onChange={setModality}
              items={[
                { id: "todos", label: "Todos" },
                { id: "externa", label: "Referencia" },
                { id: "administrada", label: "Administrado" },
              ]}
            />
          </div>
        </Card>

        <div className="space-y-4">
          <TextInput placeholder="Buscar por nombre, etiqueta o nota…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {shown.length === 0 ? (
            <Empty>{resources.rows.length === 0 ? "Todavía no hay referencias. Agregá un archivo de tu computadora." : "No hay recursos con ese filtro."}</Empty>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {shown.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`glass flex flex-col gap-3 p-4 text-left transition hover:bg-white/90 ${
                    missing[r.id] ? "ring-2 ring-rosa/50" : r.id === selectedId ? "ring-2 ring-azul/40" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${KIND_TONE[String(r.kind)] ?? "bg-mist text-tinta"}`}>{String(r.kind || "ARCHIVO")}</span>
                    <Chip tone="mist">Referencia externa</Chip>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{String(r.name)}</div>
                    <div className="truncate text-xs text-slate-text">{String(r.folder || "Sin carpeta")}</div>
                  </div>
                  {missing[r.id] && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rosa">
                      <AlertTriangle size={13} /> No se encuentra el archivo
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {selected ? (
          <ResourceEditor key={selected.id} resource={selected} missing={!!missing[selected.id]} onAskDelete={() => setPending(selected)} />
        ) : (
          <Card>
            <Empty>Elegí un recurso para ver su ruta y editarlo.</Empty>
          </Card>
        )}
      </div>

      <AddResourceModal open={adding} onClose={() => setAdding(false)} onCreate={createResource} />
      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={`«${pending ? String(pending.name) : ""}» se quita de la biblioteca. El archivo original no se toca.`}
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

function AddResourceModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (name: string, path: string, folder: string) => void }) {
  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  const [folder, setFolder] = useState("");
  return (
    <Modal
      open={open}
      title="Agregar referencia"
      onClose={onClose}
      footer={
        <Button variant="primary" disabled={!name.trim() || !path.trim()} onClick={() => onCreate(name.trim(), path.trim(), folder.trim())}>
          Agregar
        </Button>
      }
    >
      <p className="text-sm text-slate-text">Se guarda la ruta del archivo. El archivo no se copia: si lo movés, Edumi te avisa para volver a vincularlo.</p>
      <Field label="Nombre">
        <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Gramática inglesa · Swan" />
      </Field>
      <Field label="Ruta del archivo">
        <TextInput value={path} onChange={(e) => setPath(e.target.value)} placeholder="D:\Materiales\Gramática.pdf" />
      </Field>
      <Field label="Carpeta">
        <TextInput value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="Gramática" />
      </Field>
    </Modal>
  );
}

function ResourceEditor({ resource, missing, onAskDelete }: { resource: Row; missing: boolean; onAskDelete: () => void }) {
  const { draft, set, status, error } = useRecordDraft("resources", resource);
  const d = draft ?? resource;
  const [opening, setOpening] = useState(false);
  const [relinkError, setRelinkError] = useState<string | null>(null);

  const open = async () => {
    setRelinkError(null);
    setOpening(true);
    try {
      await openResource(String(d.path));
    } catch (e) {
      setRelinkError(errorText(e));
    } finally {
      setOpening(false);
    }
  };

  const relink = async () => {
    setRelinkError(null);
    try {
      const chosen = await pickAnyFilePath();
      if (!chosen) return;
      set("path", chosen);
      set("kind", kindFromPath(chosen));
    } catch (e) {
      setRelinkError(errorText(e));
    }
  };

  return (
    <Card className="space-y-5 self-start">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-text">
          <FileText size={16} /> <span className="section-label">Recurso</span>
        </div>
        <SaveBadge status={status} error={error} />
      </div>
      <Field label="Nombre">
        <TextInput value={String(d.name ?? "")} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field label="Ruta">
        <TextInput value={String(d.path ?? "")} onChange={(e) => set("path", e.target.value)} />
      </Field>
      {missing && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-rosa/10 px-4 py-3 text-sm text-rosa">
          <span>No se encuentra el archivo en esa ruta.</span>
          <Button variant="secondary" className="h-8 shrink-0" icon={<Link2 size={13} />} onClick={relink}>
            Volver a vincular…
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <TextInput value={String(d.kind ?? "")} onChange={(e) => set("kind", e.target.value.toUpperCase())} />
        </Field>
        <Field label="Carpeta">
          <TextInput value={String(d.folder ?? "")} onChange={(e) => set("folder", e.target.value)} />
        </Field>
      </div>
      <Field label="Modalidad">
        <Select value={String(d.modality ?? "externa")} disabled>
          <option value="externa">Referencia externa</option>
          <option value="administrada">Administrado (copia en la app)</option>
        </Select>
      </Field>
      <Field label="Notas">
        <TextArea value={String(d.notes ?? "")} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm">
          Favorito <Toggle checked={bool(d.favorite)} onChange={(v) => set("favorite", toFlag(v))} label="Favorito" />
        </span>
        <Star size={16} className="text-silver" aria-hidden />
      </div>
      <div className="flex items-center justify-between">
        <Button variant="soft" className="h-9" icon={<ExternalLink size={14} />} onClick={open} disabled={opening || missing}>
          Abrir archivo
        </Button>
        <Button variant="danger" className="h-9" icon={<Trash2 size={14} />} onClick={onAskDelete}>
          Quitar
        </Button>
      </div>
      <ErrorNotice message={relinkError} />
    </Card>
  );
}
