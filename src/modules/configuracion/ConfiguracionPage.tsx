import { useEffect, useState } from "react";
import { Archive, DownloadCloud, RotateCcw, Trash2 } from "lucide-react";
import { checkForUpdate, installPendingUpdate, useAppVersion, type UpdateStatus } from "../../lib/updates";
import { call } from "../../lib/backend";
import { openResource } from "../../lib/files";
import { hasSampleData, loadSampleData, removeSampleData } from "../../lib/sample";
import { backupFolder, createBackup, formatBytes, listBackups, restoreBackup, type BackupInfo } from "../../lib/backups";
import { db, errorText, type Row } from "../../lib/db";
import { useSettings } from "../../lib/settings";
import { TRASH_TABLES } from "../../lib/trash";
import { listMonitors } from "../../lib/session";
import EraseCard from "./EraseCard";
import { NAV_MODULES, PAGE_TITLES } from "../../shell/modules";
import { PAGE_IDS, type PageId } from "../../shell/routes";
import type { MonitorInfo } from "../../domain/types";
import { Button, Card, ComingSoon, ConfirmDialog, Empty, ErrorNotice, Field, PageHeader, Select, TextInput, Toggle } from "../../ui";
import type { PageProps } from "../../shell/types";

type Section = "general" | "datos" | "proyector" | "ia" | "actualizaciones" | "acerca";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "general", label: "General" },
  { id: "datos", label: "Datos y papelera" },
  { id: "proyector", label: "Proyector" },
  { id: "ia", label: "Asistente IA" },
  { id: "actualizaciones", label: "Actualizaciones" },
  { id: "acerca", label: "Acerca de" },
];

/** Configuración: preferencias, papelera, proyector e IA (sección 7.3). */
export default function ConfiguracionPage(_props: PageProps) {
  const [section, setSection] = useState<Section>("general");
  const [error, setError] = useState<string | null>(null);
  const settings = useSettings();
  const v = settings.values;
  const version = useAppVersion();

  return (
    <>
      <PageHeader title="Configuración" subtitle="Preferencias, respaldos y actualizaciones. Los respaldos protegen tus datos; las actualizaciones llegan desde GitHub." />
      <ErrorNotice message={error ?? settings.error} />
      <div className="mt-4 grid gap-6 xl:grid-cols-[220px_1fr]">
        <Card className="space-y-1 p-3">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`block w-full rounded-2xl px-4 py-2.5 text-left text-sm ${section === s.id ? "bg-sky-hint font-semibold" : "text-slate-text hover:bg-white/70"}`}
            >
              {s.label}
            </button>
          ))}
        </Card>

        <Card className="space-y-6">
          {section === "general" && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Idioma de la interfaz">
                  <Select value={v.language ?? "es"} onChange={(e) => settings.set("language", e.target.value)}>
                    <option value="es">Español</option>
                  </Select>
                </Field>
                <Field label="Vista de inicio">
                  <Select value={v.startView ?? "inicio"} onChange={(e) => settings.set("startView", e.target.value)}>
                    {NAV_MODULES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Escala de niveles" hint="Por defecto, MCER A1–C2. La escala escolar queda para más adelante.">
                  <Select value={v.levelScale ?? "MCER"} onChange={(e) => settings.set("levelScale", e.target.value)}>
                    <option value="MCER">MCER (A1–C2)</option>
                  </Select>
                </Field>
              </div>
              <div>
                <div className="section-label mb-3">Módulos visibles en la barra</div>
                <div className="grid gap-2 md:grid-cols-2">
                  {PAGE_IDS.filter((id) => id !== "configuracion").map((id: PageId) => {
                    const on = settings.visibleModules.includes(id);
                    return (
                      <label key={id} className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-2.5 text-sm">
                        {PAGE_TITLES[id]}
                        <Toggle
                          checked={on}
                          label={`Mostrar ${PAGE_TITLES[id]}`}
                          onChange={(next) => {
                            const list = next ? [...settings.visibleModules, id] : settings.visibleModules.filter((x) => x !== id);
                            settings.set("visibleModules", JSON.stringify(PAGE_IDS.filter((p) => list.includes(p))));
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {section === "datos" && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Conservar lo eliminado (días)" hint="Pasado este plazo, la papelera se vacía sola al abrir la app.">
                  <TextInput
                    type="number"
                    min={1}
                    value={v.trashRetentionDays ?? "30"}
                    onChange={(e) => settings.set("trashRetentionDays", String(Math.max(1, Number(e.target.value) || 30)))}
                  />
                </Field>
                <div className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3 text-sm md:col-span-1">
                  Respaldo automático al cerrar
                  <Toggle
                    checked={(v.autoBackupOnClose ?? "1") === "1"}
                    onChange={(on) => settings.set("autoBackupOnClose", on ? "1" : "0")}
                    label="Respaldo automático al cerrar"
                  />
                </div>
                <Field label="Respaldos a conservar" hint="Se borran los más viejos al crear uno nuevo.">
                  <TextInput
                    type="number"
                    min={1}
                    value={v.backupKeep ?? "10"}
                    onChange={(e) => settings.set("backupKeep", String(Math.max(1, Number(e.target.value) || 10)))}
                  />
                </Field>
              </div>
              <BackupCard onError={setError} />
              <SampleDataCard onError={setError} />
              <LogCard onError={setError} />
              <Trash onError={setError} />
              <EraseCard onError={setError} />
            </>
          )}

          {section === "proyector" && <ProjectorSettings value={v.projectorMonitor ?? "0"} onChange={(x) => settings.set("projectorMonitor", x)} />}

          {section === "ia" && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Proveedor">
                  <Select value={v.aiProvider ?? ""} onChange={(e) => settings.set("aiProvider", e.target.value)}>
                    <option value="">A configurar</option>
                  </Select>
                </Field>
                <Field label="Modelo">
                  <TextInput value={v.aiModel ?? ""} onChange={(e) => settings.set("aiModel", e.target.value)} placeholder="Según el proveedor" />
                </Field>
              </div>
              <Field label="API Key">
                <TextInput disabled value="" placeholder="Se guarda en el Administrador de credenciales de Windows (capa 2)" />
              </Field>
              <div className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3 text-sm">
                Activar el asistente
                <Toggle checked={v.aiEnabled === "1"} onChange={(on) => settings.set("aiEnabled", on ? "1" : "0")} label="Activar el asistente" />
              </div>
              <div className="text-sm text-slate-text">
                <ComingSoon text="Conexión con el proveedor: capa 2" />
              </div>
            </>
          )}

          {section === "actualizaciones" && <UpdatesSection onError={setError} version={version} />}

          {section === "acerca" && (
            <div className="space-y-4 text-sm">
              <div className="font-display text-2xl font-semibold">Edumi</div>
              <p className="text-slate-text">Versión {version}</p>
              <p className="text-slate-text">
                Incluye la base de datos, los módulos de trabajo, la sesión de clase con proyector, los juegos jugables, la exportación a PDF y DOCX, y los respaldos. Pendiente: la conexión con el asistente de IA y la firma de código de Windows. Atajos: presioná ? para verlos.</p>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function UpdatesSection({ onError, version }: { onError: (m: string | null) => void; version: string }) {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    onError(null);
    try {
      setStatus(await checkForUpdate());
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const install = async () => {
    setBusy(true);
    onError(null);
    try {
      await installPendingUpdate();
    } catch (e) {
      onError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl bg-white/70 p-4 text-sm">
      <div className="section-label">Actualizaciones</div>
      <p className="text-slate-text">La versión instalada es la {version}. Las actualizaciones se publican en GitHub y se verifican con firma antes de instalarse.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={check} disabled={busy}>
          Buscar actualizaciones
        </Button>
        {status && !status.available && <span className="text-verde-texto">Estás en la última versión.</span>}
        {status?.available && (
          <>
            <span>Hay una versión nueva: <strong>{status.version}</strong></span>
            <Button variant="primary" onClick={install} disabled={busy}>
              Instalar y reiniciar
            </Button>
          </>
        )}
      </div>
      {status?.available && status.notes && <p className="whitespace-pre-line text-xs text-slate-text">{status.notes}</p>}
    </div>
  );
}

function BackupCard({ onError }: { onError: (m: string | null) => void }) {
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [toRestore, setToRestore] = useState<BackupInfo | null>(null);

  const load = async () => {
    try {
      setBackups(await listBackups());
      setFolder(await backupFolder());
    } catch (e) {
      onError(errorText(e));
    }
  };
  useEffect(() => {
    load();
    // Solo al montar.
  }, []);

  const create = async () => {
    setBusy(true);
    setInfo(null);
    onError(null);
    try {
      const made = await createBackup();
      setInfo(`Respaldo creado: ${made.name}`);
      await load();
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!toRestore) return;
    setBusy(true);
    try {
      const safety = await restoreBackup(toRestore.name);
      setToRestore(null);
      setInfo(`Restaurado desde ${toRestore.name}. Se guardó una copia previa: ${safety.name}`);
      await load();
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const last = backups[0];
  return (
    <div className="space-y-4 rounded-2xl bg-white/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="section-label">Respaldos de la base</div>
          <div className="mt-1 text-sm">
            {last ? `Último respaldo: ${new Date(last.modified_ms).toLocaleString("es")} · ${formatBytes(last.bytes)}` : "Todavía no hay respaldos."}
          </div>
          {folder && <div className="mt-0.5 break-all text-xs text-slate-text">Carpeta: {folder}</div>}
        </div>
        <Button variant="primary" icon={<DownloadCloud size={13} />} onClick={create} disabled={busy}>
          Crear respaldo ahora
        </Button>
      </div>
      {info && <p className="text-xs text-verde-texto">{info}</p>}
      {backups.length > 0 && (
        <ul className="max-h-48 space-y-1 overflow-y-auto scroll-thin text-xs">
          {backups.map((b) => (
            <li key={b.name} className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 hover:bg-white">
              <span className="truncate">
                <Archive size={12} className="mr-1.5 inline text-slate-text" />
                {new Date(b.modified_ms).toLocaleString("es")} · {formatBytes(b.bytes)}
              </span>
              <Button variant="ghost" className="h-7 px-2.5" icon={<RotateCcw size={12} />} onClick={() => setToRestore(b)} disabled={busy}>
                Restaurar…
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={toRestore !== null}
        title="Restaurar respaldo"
        message="Los datos actuales se reemplazan por los del respaldo. Antes se guarda una copia de la base actual. Después conviene reiniciar la app para ver los datos."
        confirmLabel="Restaurar"
        danger
        onCancel={() => setToRestore(null)}
        onConfirm={restore}
      />
    </div>
  );
}

function ProjectorSettings({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  useEffect(() => {
    listMonitors().then(setMonitors).catch(() => setMonitors([]));
  }, []);
  return (
    <div className="space-y-4">
      <Field label="Pantalla del proyector" hint="El modo clase abre el proyector en este monitor.">
        <Select value={value} onChange={(e) => onChange(e.target.value)}>
          {monitors.length === 0 && <option value="0">Monitor principal</option>}
          {monitors.map((m) => (
            <option key={m.index} value={String(m.index)}>
              {m.name} · {m.width}×{m.height}
            </option>
          ))}
        </Select>
      </Field>
      <p className="text-xs text-slate-text">El proyector se muestra sin barra, con tipografía grande y alto contraste.</p>
    </div>
  );
}

function Trash({ onError }: { onError: (m: string | null) => void }) {
  const [rows, setRows] = useState<{ table: string; label: string; row: Row }[]>([]);
  const [pending, setPending] = useState<{ table: string; row: Row; forever: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const all: { table: string; label: string; row: Row }[] = [];
    for (const t of TRASH_TABLES) {
      try {
        const list = await db.list(t.table, true);
        list.forEach((row) => all.push({ table: t.table, label: t.label, row }));
      } catch (e) {
        onError(errorText(e));
      }
    }
    all.sort((a, b) => String(b.row.deleted_at).localeCompare(String(a.row.deleted_at)));
    setRows(all);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // Carga inicial de la papelera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restore = async (table: string, id: string) => {
    try {
      await db.restore(table, id);
      await load();
    } catch (e) {
      onError(errorText(e));
    }
  };

  const confirmPurge = async () => {
    if (!pending) return;
    try {
      await db.purge(pending.table, pending.row.id);
      onError(null);
      await load();
    } catch (e) {
      onError(errorText(e));
    }
    setPending(null);
  };

  return (
    <div className="space-y-3">
      <div className="section-label">Papelera · {rows.length} elementos</div>
      {loading && rows.length === 0 && <p className="text-sm text-slate-text">Cargando…</p>}
      {!loading && rows.length === 0 && <Empty>La papelera está vacía.</Empty>}
      <ul className="space-y-2">
        {rows.map(({ table, label, row }) => (
          <li key={`${table}-${row.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 px-4 py-3">
            <span className="min-w-0 text-sm">
              <span className="font-semibold">{String(row.name ?? row.title ?? row.term ?? "Sin nombre")}</span>
              <span className="ml-2 text-xs text-slate-text">
                {label} · eliminado el {new Date(String(row.deleted_at)).toLocaleDateString("es")}
              </span>
            </span>
            <span className="flex gap-2">
              <Button variant="secondary" className="h-8 px-3" icon={<RotateCcw size={13} />} onClick={() => restore(table, row.id)}>
                Restaurar
              </Button>
              <Button variant="danger" className="h-8 px-3" icon={<Trash2 size={13} />} onClick={() => setPending({ table, row, forever: true })}>
                Eliminar para siempre
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={pending !== null}
        title="Eliminar para siempre"
        message="Esta acción no se puede deshacer. El registro se borra de la base de datos."
        confirmLabel="Eliminar para siempre"
        danger
        onConfirm={confirmPurge}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

function SampleDataCard({ onError }: { onError: (m: string | null) => void }) {
  const [has, setHas] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => hasSampleData().then(setHas).catch((e) => onError(errorText(e)));
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    onError(null);
    try {
      await action();
      await refresh();
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl bg-white/70 p-4 text-sm">
      <div className="section-label">Datos de ejemplo</div>
      <p className="text-slate-text">
        Sirve para probar Edumi sin cargar todo a mano: un curso con cuatro alumnos, una planificación y un evento de calendario.
        Todo queda marcado con «(ejemplo)» y se puede quitar cuando quieras; lo quitado va a la papelera.
      </p>
      {has ? (
        <Button variant="secondary" onClick={() => run(removeSampleData)} disabled={busy}>
          Quitar datos de ejemplo
        </Button>
      ) : (
        <Button variant="secondary" onClick={() => run(loadSampleData)} disabled={busy || has === null}>
          Cargar datos de ejemplo
        </Button>
      )}
    </div>
  );
}

function LogCard({ onError }: { onError: (m: string | null) => void }) {
  const open = async () => {
    onError(null);
    try {
      const path = await call<string>("log_path");
      await openResource(path);
    } catch (e) {
      onError(errorText(e));
    }
  };
  return (
    <div className="space-y-3 rounded-2xl bg-white/70 p-4 text-sm">
      <div className="section-label">Registro de errores</div>
      <p className="text-slate-text">
        Guarda los errores de la app para revisarlos si algo falla. Si tenés un problema, abrilo y pasá el contenido a quien te esté ayudando.
      </p>
      <Button variant="secondary" onClick={open}>
        Abrir registro
      </Button>
    </div>
  );
}
