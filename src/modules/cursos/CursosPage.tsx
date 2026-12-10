import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { bool, toFlag } from "../../lib/format";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { pickTextFile } from "../../lib/files";
import { parseCsv } from "../../domain/csv";
import type { PageProps } from "../../shell/types";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, SaveBadge, Select, TextArea, TextInput } from "../../ui";

type Pending = { kind: "course" | "unit" | "student"; id: string; label: string } | null;

const TILE_TINTS = ["bg-sky-hint text-azul", "bg-naranja/15 text-naranja", "bg-verde/15 text-verde", "bg-violeta/15 text-violeta", "bg-rosa/12 text-rosa"];

/** Cursos: lista de cursos y ficha del elegido (sección 3.1 y pantalla 02). */
export default function CursosPage({ params, navigate }: PageProps) {
  const courses = useTable("courses");
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(params.get("course"));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const active = useMemo(() => courses.rows.filter((c) => !bool(c.archived)), [courses.rows]);
  const archived = useMemo(() => courses.rows.filter((c) => bool(c.archived)), [courses.rows]);
  const visible = showArchived ? archived : active;

  useEffect(() => {
    const exists = selectedId && courses.rows.some((c) => c.id === selectedId);
    if (!exists && visible.length > 0) setSelectedId(visible[0].id);
    if (!exists && visible.length === 0) setSelectedId(null);
  }, [visible, selectedId, courses.rows]);

  const selected = courses.rows.find((c) => c.id === selectedId);

  const createCourse = async () => {
    try {
      const row = await db.create("courses", { name: "Nuevo curso" });
      setShowArchived(false);
      setSelectedId(row.id);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      if (pending.kind === "course") {
        await db.trash("courses", pending.id);
        setSelectedId(null);
      } else if (pending.kind === "unit") {
        await db.trash("units", pending.id);
      } else {
        await db.trash("students", pending.id);
      }
    } catch (e) {
      setError(errorText(e));
    }
    setPending(null);
  };

  return (
    <>
      <PageHeader
        title="Cursos"
        subtitle={`${active.length} cursos activos · ${archived.length} archivados. Los alumnos de cada curso son los que usa la Ruleta.`}
        actions={
          <>
            <Button variant="secondary" icon={<Plus size={14} />} onClick={createCourse} data-tutorial="cursos-nuevo">
              Nuevo curso
            </Button>
          </>
        }
      />
      <ErrorNotice message={error} />

      <div className="mt-3 grid gap-4 xl:grid-cols-[230px_1fr]">
        <div className="space-y-2" data-tutorial="cursos-lista">
          {visible.length === 0 && <Empty>{showArchived ? "No hay cursos archivados." : "Todavía no hay cursos. Creá el primero."}</Empty>}
          {visible.map((c) => (
            <CourseCard key={c.id} course={c} selected={c.id === selectedId} onSelect={() => setSelectedId(c.id)} />
          ))}
          <button type="button" onClick={() => setShowArchived((v) => !v)} className="px-2 text-[12px] text-slate-text hover:text-tinta">
            {showArchived ? "← Volver a cursos activos" : `Ver cursos archivados (${archived.length}) →`}
          </button>
        </div>

        {selected ? (
          <CourseDetail
            key={selected.id}
            course={selected}
            navigate={navigate}
            onError={setError}
            onAskDelete={(label) => setPending({ kind: "course", id: selected.id, label })}
            onAskDeleteUnit={(id, label) => setPending({ kind: "unit", id, label })}
            onAskDeleteStudent={(id, label) => setPending({ kind: "student", id, label })}
          />
        ) : (
          <Card>
            <Empty>Creá un curso o elegí uno de la lista.</Empty>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={`«${pending?.label ?? ""}» se mueve a la papelera. Podés restaurarlo desde Configuración durante 30 días.`}
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

function CourseCard({ course, selected, onSelect }: { course: Row; selected: boolean; onSelect: () => void }) {
  const students = useTable("students");
  const count = students.rows.filter((s) => s.course_id === course.id && bool(s.active)).length;
  const name = String(course.name ?? "");
  const short = name.includes("·") ? name.split("·")[1]?.trim() ?? name : name;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`glass glass-hover flex w-full items-center gap-3 p-3 text-left ${selected ? "ring-2 ring-azul/45" : ""}`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-hint text-[12px] font-bold text-azul">{short.slice(0, 3)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{name}</span>
        <span className="block truncate text-[12px] text-slate-text">
          {[course.institution, course.shift].filter(Boolean).join(" · ") || "Sin datos de institución"}
        </span>
        <span className="mt-0.5 block text-[12px] text-slate-text/80">{count} alumnos</span>
      </span>
    </button>
  );
}

function CourseDetail({
  course,
  navigate,
  onError,
  onAskDelete,
  onAskDeleteUnit,
  onAskDeleteStudent,
}: {
  course: Row;
  navigate: (to: string) => void;
  onError: (m: string | null) => void;
  onAskDelete: (label: string) => void;
  onAskDeleteUnit: (id: string, label: string) => void;
  onAskDeleteStudent: (id: string, label: string) => void;
}) {
  const { draft } = useRecordDraft("courses", course);
  const units = useTable("units");
  const students = useTable("students");
  const [editing, setEditing] = useState(false);
  const [unitName, setUnitName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [report, setReport] = useState<string | null>(null);

  const myUnits = units.rows.filter((u) => u.course_id === course.id).sort((a, b) => Number(a.position) - Number(b.position));
  const myStudents = students.rows.filter((s) => s.course_id === course.id).sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  const activeCount = myStudents.filter((s) => bool(s.active)).length;
  const d = draft ?? course;
  const isArchived = bool(d.archived);

  const run = async (fn: () => Promise<unknown>) => {
    onError(null);
    try {
      await fn();
    } catch (e) {
      onError(errorText(e));
    }
  };

  const addUnit = () =>
    run(async () => {
      if (!unitName.trim()) return;
      await db.create("units", { course_id: course.id, name: unitName.trim(), position: myUnits.length + 1 });
      setUnitName("");
    });

  const addStudent = () =>
    run(async () => {
      if (!studentName.trim()) return;
      await db.create("students", { course_id: course.id, name: studentName.trim(), active: 1 });
      setStudentName("");
    });

  const importStudents = () =>
    run(async () => {
      const file = await pickTextFile(["csv"]);
      if (!file) return;
      const table = parseCsv(file.text);
      const column = table.headers.includes("nombre") ? "nombre" : table.headers.includes("name") ? "name" : null;
      if (!column) throw new Error("El CSV necesita una columna «nombre» con el nombre de cada alumno.");
      const existing = new Set(myStudents.map((s) => String(s.name).toLowerCase()));
      let added = 0;
      let skipped = 0;
      for (const row of table.rows) {
        const name = row[column];
        if (!name || existing.has(name.toLowerCase())) {
          skipped++;
          continue;
        }
        existing.add(name.toLowerCase());
        await db.create("students", { course_id: course.id, name, active: 1 });
        added++;
      }
      setReport(`Importados: ${added} alumnos. Omitidos (vacíos o repetidos): ${skipped}.`);
    });

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold">{String(d.name ?? "")}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {d.institution ? <Chip>{String(d.institution)}</Chip> : null}
            {d.shift ? <Chip>{String(d.shift)}</Chip> : null}
            <Chip tone="mist">{myStudents.length} alumnos</Chip>
            {isArchived && <Chip tone="orange">Archivado</Chip>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" icon={<Pencil size={13} />} onClick={() => setEditing(true)}>
            Editar
          </Button>
          <Button variant="soft" onClick={() => navigate(`ruleta?course=${course.id}`)}>
            Usar en Ruleta
          </Button>
          <Button variant="ghost" icon={isArchived ? <ArchiveRestore size={13} /> : <Archive size={13} />} onClick={() => run(() => db.update("courses", course.id, { archived: toFlag(!isArchived) }))}>
            {isArchived ? "Desarchivar" : "Archivar"}
          </Button>
          <Button variant="danger" icon={<Trash2 size={13} />} onClick={() => onAskDelete(String(d.name ?? "Curso"))}>
            Eliminar
          </Button>
        </div>
      </div>

      <section>
        <div className="section-label mb-2">Unidades o temas</div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {myUnits.length === 0 && <span className="text-[12px] text-slate-text">Todavía no hay unidades.</span>}
          {myUnits.map((u) => (
            <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-sky-hint/60 py-0.5 pl-2.5 pr-0.5 text-[12px]">
              <UnitNameInput id={u.id} name={String(u.name)} onError={onError} />
              <button type="button" aria-label={`Eliminar ${String(u.name)}`} onClick={() => onAskDeleteUnit(u.id, String(u.name))} className="grid h-5 w-5 place-items-center rounded-full text-slate-text hover:bg-white">
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-1.5">
          <TextInput
            placeholder="Nueva unidad (ej.: Unit 4 · Present Perfect)"
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void addUnit()}
            className="max-w-sm"
          />
          <Button variant="secondary" onClick={addUnit}>
            Agregar
          </Button>
        </div>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="section-label">Alumnos · {activeCount} activos en la ruleta</div>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <TextInput placeholder="Nombre del alumno" value={studentName} onChange={(e) => setStudentName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addStudent()} className="w-full sm:w-52" />
            <Button variant="secondary" icon={<Plus size={13} />} onClick={addStudent}>
              Agregar alumno
            </Button>
            <Button variant="secondary" icon={<Upload size={13} />} onClick={importStudents}>
              Importar CSV
            </Button>
          </div>
        </div>
        {report && <p className="mb-2 rounded-xl bg-verde/10 px-3 py-2 text-[12px] text-verde">{report}</p>}
        {myStudents.length === 0 ? (
          <Empty>Agregá alumnos por nombre o importalos desde un CSV con la columna «nombre». Se usan en la Ruleta; no se guardan calificaciones ni historial.</Empty>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {myStudents.map((s, i) => (
              <StudentTile
                key={s.id}
                id={s.id}
                name={String(s.name)}
                active={bool(s.active)}
                tint={TILE_TINTS[i % TILE_TINTS.length]}
                onError={onError}
                onAskDelete={() => onAskDeleteStudent(s.id, String(s.name))}
              />
            ))}
          </ul>
        )}
      </section>

      <CourseEditor open={editing} course={course} onClose={() => setEditing(false)} />
    </Card>
  );
}

function CourseEditor({ open, course, onClose }: { open: boolean; course: Row; onClose: () => void }) {
  const { draft, set, status, error } = useRecordDraft("courses", course);
  const d = draft ?? course;
  return (
    <Modal
      open={open}
      title="Editar curso"
      onClose={onClose}
      footer={
        <>
          <SaveBadge status={status} error={error} />
          <Button variant="primary" onClick={onClose}>
            Listo
          </Button>
        </>
      }
    >
      <Field label="Nombre">
        <TextInput value={String(d.name ?? "")} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Institución">
          <TextInput value={String(d.institution ?? "")} onChange={(e) => set("institution", e.target.value)} />
        </Field>
        <Field label="Año o nivel">
          <TextInput value={String(d.level ?? "")} onChange={(e) => set("level", e.target.value)} />
        </Field>
        <Field label="División">
          <TextInput value={String(d.division ?? "")} onChange={(e) => set("division", e.target.value)} />
        </Field>
        <Field label="Turno">
          <Select value={String(d.shift ?? "")} onChange={(e) => set("shift", e.target.value)}>
            <option value="">Sin turno</option>
            <option value="mañana">Mañana</option>
            <option value="tarde">Tarde</option>
            <option value="noche">Noche</option>
          </Select>
        </Field>
      </div>
      <Field label="Observaciones generales">
        <TextArea value={String(d.notes ?? "")} onChange={(e) => set("notes", e.target.value)} />
      </Field>
    </Modal>
  );
}

function UnitNameInput({ id, name, onError }: { id: string; name: string; onError: (m: string | null) => void }) {
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  return (
    <input
      aria-label="Nombre de la unidad"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        if (value.trim() && value !== name) db.update("units", id, { name: value.trim() }).catch((e) => onError(errorText(e)));
      }}
      className="w-36 bg-transparent text-[12px] focus:outline-none"
    />
  );
}

function StudentTile({
  id,
  name,
  active,
  tint,
  onError,
  onAskDelete,
}: {
  id: string;
  name: string;
  active: boolean;
  tint: string;
  onError: (m: string | null) => void;
  onAskDelete: () => void;
}) {
  const toggle = () => db.update("students", id, { active: toFlag(!active) }).catch((e) => onError(errorText(e)));
  return (
    <li className="glass group flex items-center gap-2 px-2.5 py-1.5">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${tint}`}>{name.charAt(0).toUpperCase()}</span>
      <span className={`min-w-0 flex-1 truncate text-[12px] font-medium ${active ? "" : "text-slate-text line-through decoration-silver"}`}>{name}</span>
      <button
        type="button"
        onClick={toggle}
        aria-label={active ? `Excluir a ${name} de la ruleta` : `Incluir a ${name} en la ruleta`}
        className={`rounded-full px-2 py-0.5 text-[12px] font-medium transition-colors ${active ? "bg-sky-hint text-tinta" : "bg-mist text-slate-text"}`}
      >
        {active ? "Activo" : "Excluido"}
      </button>
      <button type="button" aria-label={`Eliminar a ${name}`} onClick={onAskDelete} className="grid h-5 w-5 place-items-center rounded-full text-slate-text opacity-0 transition-opacity hover:bg-mist group-hover:opacity-100">
        <Trash2 size={11} />
      </button>
    </li>
  );
}
