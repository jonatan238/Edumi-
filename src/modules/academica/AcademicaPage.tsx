import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { shortDate } from "../../lib/format";
import { useTable } from "../../lib/hooks";
import { EventDialog } from "../shared/EventDialog";
import { Button, Card, Chip, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, Select, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";

type Form = "materia" | "tarea" | "examen" | null;

const PRIORITY_TONE: Record<string, "rose" | "blue" | "mist"> = { alta: "rose", media: "blue", baja: "mist" };

/** Organización académica: materias, tareas, evaluaciones y calendario mensual (sección 7.2). */
export default function AcademicaPage(_props: PageProps) {
  const subjects = useTable("subjects");
  const tasks = useTable("tasks");
  const evaluations = useTable("evaluations");
  const events = useTable("calendar_events");
  const courses = useTable("courses");
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [form, setForm] = useState<Form>(null);
  const [eventOpen, setEventOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trashTask, setTrashTask] = useState<Row | null>(null);

  const days = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(month);
    start.setDate(1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const sameDay = (iso: string | null | undefined, day: Date) => {
    if (!iso) return false;
    const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
    return d.toDateString() === day.toDateString();
  };

  const pendingTasks = tasks.rows.filter((t) => t.status !== "hecha").sort((a, b) => String(a.due_date ?? "").localeCompare(String(b.due_date ?? "")));
  const upcomingExams = evaluations.rows.filter((e) => Date.parse(String(e.date)) >= Date.now() - 86400000).sort((a, b) => Date.parse(String(a.date)) - Date.parse(String(b.date)));
  const monthName = new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(month);

  const toggleTask = async (t: Row) => {
    try {
      await db.update("tasks", t.id, { status: t.status === "hecha" ? "pendiente" : "hecha" });
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Organización académica"
        subtitle={`${monthName} · ${upcomingExams.length} exámenes próximos. Acá ves los exámenes de tu facultad, ordenados por fecha.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setForm("materia")}>
              Nueva materia
            </Button>
            <Button variant="secondary" onClick={() => setEventOpen(true)}>
              Nuevo evento
            </Button>
            <Button variant="secondary" onClick={() => setForm("examen")}>
              Nuevo examen
            </Button>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setForm("tarea")}>
              Nueva tarea
            </Button>
          </>
        }
      />
      <ErrorNotice message={error} />

      <div className="mt-4 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-display text-lg font-semibold capitalize">{monthName}</span>
            <div className="flex gap-2">
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Mes anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
                <ChevronLeft size={16} />
              </Button>
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Mes siguiente" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-text">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const inMonth = day.getMonth() === month.getMonth();
              const isToday = day.toDateString() === new Date().toDateString();
              const dayEvents = events.rows.filter((e) => sameDay(String(e.starts_at), day));
              const dayTasks = tasks.rows.filter((t) => sameDay(t.due_date as string | null, day) && t.status !== "hecha");
              const dayExams = evaluations.rows.filter((e) => sameDay(String(e.date), day));
              return (
                <div key={day.toISOString()} className={`min-h-[72px] rounded-xl p-1.5 ${inMonth ? "bg-white/70" : "bg-white/30 text-slate-text/70"} ${isToday ? "ring-2 ring-azul/50" : ""}`}>
                  <div className={`text-xs font-semibold ${isToday ? "text-azul-texto" : ""}`}>{day.getDate()}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {dayEvents.slice(0, 2).map((e) => (
                      <span key={e.id} className="block h-1.5 w-1.5 rounded-full bg-azul" title={String(e.title)} />
                    ))}
                    {dayTasks.map((t) => (
                      <span key={t.id} className="block h-1.5 w-1.5 rounded-full bg-rosa" title={String(t.title)} />
                    ))}
                    {dayExams.map((e) => (
                      <span key={e.id} className="block h-1.5 w-1.5 rounded-full bg-tinta" title={String(e.title)} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-4 text-xs text-slate-text">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-azul" /> Clases y eventos</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rosa" /> Entregas</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-tinta" /> Exámenes</span>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3">
            <div className="section-label">Tareas pendientes · {pendingTasks.length}</div>
            {pendingTasks.length === 0 && <Empty>No hay tareas pendientes.</Empty>}
            {pendingTasks.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-white/75 px-4 py-3">
                <input type="checkbox" aria-label={`Marcar ${String(t.title)} como hecha`} checked={false} onChange={() => toggleTask(t)} className="h-4 w-4 accent-azul" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{String(t.title)}</div>
                  <div className="text-xs text-slate-text">
                    {subjects.rows.find((s) => s.id === t.subject_id)?.name ? String(subjects.rows.find((s) => s.id === t.subject_id)?.name) : "Sin materia"}
                    {t.due_date ? ` · ${shortDate(t.due_date as string)}` : ""}
                  </div>
                </div>
                <Chip tone={PRIORITY_TONE[String(t.priority)] ?? "mist"}>{String(t.priority)}</Chip>
                <button type="button" onClick={() => setTrashTask(t)} className="text-xs text-rosa-texto hover:underline">
                  Quitar
                </button>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <div className="section-label">Exámenes</div>
            {upcomingExams.length === 0 && <Empty>No hay exámenes cargados.</Empty>}
            {upcomingExams.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-2xl bg-white/75 px-4 py-3">
                <div>
                  <div className="text-sm font-medium">{String(e.title)}</div>
                  <div className="text-xs text-slate-text">{subjects.rows.find((s) => s.id === e.subject_id)?.name ? String(subjects.rows.find((s) => s.id === e.subject_id)?.name) : "Sin materia"} · {String(e.kind)}</div>
                </div>
                <span className="font-display text-sm font-semibold">{shortDate(String(e.date))}</span>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <div className="section-label">Materias</div>
            <div className="flex flex-wrap gap-2">
              {subjects.rows.length === 0 && <span className="text-sm text-slate-text">Todavía no hay materias.</span>}
              {subjects.rows.map((s) => (
                <Chip key={s.id} tone="blue">{String(s.name)}</Chip>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <SubjectModal open={form === "materia"} onClose={() => setForm(null)} onDone={() => setForm(null)} onError={setError} />
      <TaskModal open={form === "tarea"} subjects={subjects.rows} onClose={() => setForm(null)} onError={setError} />
      <ExamModal open={form === "examen"} subjects={subjects.rows} onClose={() => setForm(null)} onError={setError} />
      <EventDialog open={eventOpen} courses={courses.rows} onClose={() => setEventOpen(false)} />
      <ConfirmDialog
        open={trashTask !== null}
        title="Mover a la papelera"
        message={`«${trashTask ? String(trashTask.title) : ""}» se mueve a la papelera.`}
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={async () => {
          if (trashTask) {
            try {
              await db.trash("tasks", trashTask.id);
            } catch (e) {
              setError(errorText(e));
            }
          }
          setTrashTask(null);
        }}
        onCancel={() => setTrashTask(null)}
      />
    </>
  );
}

function SubjectModal({ open, onClose, onDone, onError }: { open: boolean; onClose: () => void; onDone: () => void; onError: (m: string) => void }) {
  const [name, setName] = useState("");
  const save = async () => {
    try {
      await db.create("subjects", { name: name.trim() });
      setName("");
      onDone();
    } catch (e) {
      onError(errorText(e));
    }
  };
  return (
    <Modal open={open} title="Nueva materia" onClose={onClose} footer={<Button variant="primary" disabled={!name.trim()} onClick={save}>Crear materia</Button>}>
      <Field label="Nombre">
        <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Fonética y Fonología" />
      </Field>
    </Modal>
  );
}

function TaskModal({ open, subjects, onClose, onError }: { open: boolean; subjects: Row[]; onClose: () => void; onError: (m: string) => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [priority, setPriority] = useState("media");
  const save = async () => {
    try {
      await db.create("tasks", { title: title.trim(), due_date: due || null, subject_id: subjectId || null, priority, status: "pendiente" });
      setTitle("");
      setDue("");
      onClose();
    } catch (e) {
      onError(errorText(e));
    }
  };
  return (
    <Modal open={open} title="Nueva tarea" onClose={onClose} footer={<Button variant="primary" disabled={!title.trim()} onClick={save}>Crear tarea</Button>}>
      <Field label="Título">
        <TextInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha límite">
          <TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <Field label="Prioridad">
          <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </Select>
        </Field>
      </div>
      <Field label="Materia">
        <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">Sin materia</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {String(s.name)}
            </option>
          ))}
        </Select>
      </Field>
    </Modal>
  );
}

function ExamModal({ open, subjects, onClose, onError }: { open: boolean; subjects: Row[]; onClose: () => void; onError: (m: string) => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [kind, setKind] = useState("parcial");
  const save = async () => {
    try {
      await db.create("evaluations", { title: title.trim(), date, subject_id: subjectId || null, kind });
      onClose();
    } catch (e) {
      onError(errorText(e));
    }
  };
  return (
    <Modal open={open} title="Nuevo examen" onClose={onClose} footer={<Button variant="primary" disabled={!title.trim() || !date} onClick={save}>Crear examen</Button>}>
      <Field label="Título">
        <TextInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Tipo">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="parcial">Parcial</option>
            <option value="final">Final</option>
          </Select>
        </Field>
      </div>
      <Field label="Materia">
        <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">Sin materia</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {String(s.name)}
            </option>
          ))}
        </Select>
      </Field>
    </Modal>
  );
}
