import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { fromLocalInput, parseJson, toLocalInput } from "../../lib/format";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { EVENT_CATEGORIES, EventDialog } from "../shared/EventDialog";
import { Button, Card, ComingSoon, Empty, ErrorNotice, Field, PageHeader, SaveBadge, Select, TextArea, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";

interface Activity {
  phase: "Inicio" | "Desarrollo" | "Cierre";
  title: string;
  minutes: number;
}

const PHASES: Activity["phase"][] = ["Inicio", "Desarrollo", "Cierre"];
const CATEGORY_TONE: Record<string, string> = {
  clase: "bg-sky-hint/80 text-tinta",
  actividad: "bg-violeta/15 text-tinta",
  materia: "bg-mist text-tinta",
  entrega: "bg-naranja/15 text-tinta",
  examen: "bg-rosa/15 text-tinta",
  personal: "bg-white text-tinta border border-mist",
};
const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie"];

/** Planificador: semana de clases y eventos, y planificaciones con su constructor (sección 5.2). */
export default function PlanificadorPage({ params }: PageProps) {
  const events = useTable("calendar_events");
  const plans = useTable("lesson_plans");
  const courses = useTable("courses");
  const units = useTable("units");
  const [weekOffset, setWeekOffset] = useState(0);
  const [planId, setPlanId] = useState<string | null>(params.get("plan"));
  const [editing, setEditing] = useState<{ open: boolean; event: Row | null; day?: Date }>({ open: false, event: null });
  const [error, setError] = useState<string | null>(null);

  const monday = useMemo(() => {
    const d = new Date();
    const offset = (d.getDay() + 6) % 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const days = DAY_NAMES.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  const weekEvents = (day: Date) =>
    events.rows
      .filter((e) => {
        const t = new Date(String(e.starts_at));
        return t.toDateString() === day.toDateString();
      })
      .sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));

  const plan = plans.rows.find((p) => p.id === planId) ?? plans.rows[0];

  const createPlan = async () => {
    try {
      const row = await db.create("lesson_plans", { name: "Nueva planificación", duration_min: 40, activities: "[]" });
      setPlanId(row.id);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const weekLabel = `${days[0].getDate()} al ${days[4].getDate()} de ${new Intl.DateTimeFormat("es", { month: "long" }).format(days[4])} ${days[4].getFullYear()}`;

  return (
    <>
      <PageHeader title="Planificador" subtitle={`Semana del ${weekLabel}`} actions={
        <>
          <Button variant="secondary" disabled title="Disponible en la capa 2">
            Plantillas
          </Button>
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ open: true, event: null })}>
            Nuevo evento
          </Button>
        </>
      } />
      <ErrorNotice message={error} />

      <div className="mt-4 grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Card className="p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Semana anterior" onClick={() => setWeekOffset((w) => w - 1)}>
                <ChevronLeft size={16} />
              </Button>
              <span className="font-display text-base font-semibold">
                {new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(monday)}
              </span>
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Semana siguiente" onClick={() => setWeekOffset((w) => w + 1)}>
                <ChevronRight size={16} />
              </Button>
            </div>
            <Button variant="ghost" className="h-9" onClick={() => setWeekOffset(0)}>
              Hoy
            </Button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {days.map((day, i) => {
              const isToday = day.toDateString() === new Date().toDateString();
              return (
                <div key={i} className={`min-h-[320px] rounded-2xl p-2 ${isToday ? "bg-white/90 ring-2 ring-azul/40" : "bg-white/50"}`}>
                  <button
                    type="button"
                    onClick={() => setEditing({ open: true, event: null, day })}
                    className="mb-2 flex w-full items-baseline justify-between px-1 text-left"
                  >
                    <span className="text-xs font-semibold text-slate-text">{DAY_NAMES[i]}</span>
                    <span className="font-display text-sm font-semibold">{day.getDate()}</span>
                  </button>
                  <div className="space-y-1.5">
                    {weekEvents(day).map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => setEditing({ open: true, event: e })}
                        className={`block w-full rounded-xl px-2.5 py-2 text-left text-xs transition hover:brightness-95 ${CATEGORY_TONE[String(e.category)] ?? ""}`}
                      >
                        <span className="block font-semibold">
                          {new Date(String(e.starts_at)).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <span className="block truncate">{String(e.title)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-text">
            {EVENT_CATEGORIES.map((c) => (
              <span key={c.id} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_TONE[c.id]?.split(" ")[0] ?? "bg-mist"}`} />
                {c.label}
              </span>
            ))}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="section-label">Planificaciones</span>
              <Button variant="soft" className="h-8" icon={<Plus size={14} />} onClick={createPlan}>
                Nueva planificación
              </Button>
            </div>
            {plans.rows.length === 0 ? (
              <Empty>Creá una planificación para organizar una clase, con objetivo y actividades.</Empty>
            ) : (
              <div className="flex flex-wrap gap-2">
                {plans.rows.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={`rounded-full px-3.5 py-1.5 text-sm transition ${p.id === plan?.id ? "bg-sky-hint font-semibold" : "bg-white/80 text-slate-text"}`}
                  >
                    {String(p.name)}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {plan && (
            <PlanEditor key={plan.id} plan={plan} courses={courses.rows} units={units.rows} />
          )}
        </div>
      </div>

      <EventDialog
        open={editing.open}
        event={editing.event}
        defaultStart={editing.day ? new Date(editing.day.getFullYear(), editing.day.getMonth(), editing.day.getDate(), 9, 0) : undefined}
        courses={courses.rows}
        onClose={() => setEditing({ open: false, event: null })}
      />
    </>
  );
}

function PlanEditor({ plan, courses, units }: { plan: Row; courses: Row[]; units: Row[] }) {
  const { draft, set, status, error } = useRecordDraft("lesson_plans", plan);
  const d = draft ?? plan;
  const activities = parseJson<Activity[]>(d.activities, []);
  const total = activities.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
  const duration = Number(d.duration_min) || 0;
  const over = duration > 0 && total > duration;
  const courseUnits = units.filter((u) => u.course_id === d.course_id);

  const [phase, setPhase] = useState<Activity["phase"]>("Inicio");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("10");

  const addActivity = () => {
    if (!title.trim()) return;
    set("activities", [...activities, { phase, title: title.trim(), minutes: Math.max(0, Number(minutes) || 0) }]);
    setTitle("");
  };
  const removeActivity = (index: number) => set("activities", activities.filter((_, i) => i !== index));

  return (
    <Card className="space-y-5 p-5">
      <div className="flex items-center justify-between gap-2">
        <TextInput
          aria-label="Nombre de la planificación"
          value={String(d.name ?? "")}
          onChange={(e) => set("name", e.target.value)}
          className="!h-auto border-transparent bg-transparent px-0 font-display text-xl font-semibold shadow-none focus:!ring-0"
        />
        <SaveBadge status={status} error={error} />
      </div>

      <div className="grid grid-cols-2 gap-3">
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
        <Field label="Unidad">
          <Select value={String(d.unit_id ?? "")} onChange={(e) => set("unit_id", e.target.value || null)} disabled={!d.course_id}>
            <option value="">Sin unidad</option>
            {courseUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {String(u.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Inicio de la clase">
          <TextInput type="datetime-local" value={toLocalInput(d.starts_at as string | null)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} />
        </Field>
        <Field label="Duración prevista (min)">
          <TextInput type="number" min={0} value={String(d.duration_min ?? 0)} onChange={(e) => set("duration_min", Math.max(0, Number(e.target.value) || 0))} />
        </Field>
      </div>

      <Field label="Objetivos">
        <TextArea value={String(d.objectives ?? "")} onChange={(e) => set("objectives", e.target.value)} placeholder="Qué van a poder hacer los alumnos al final de la clase" />
      </Field>
      <Field label="Contenidos">
        <TextArea value={String(d.contents ?? "")} onChange={(e) => set("contents", e.target.value)} />
      </Field>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <span className="section-label">Constructor de clase</span>
          <span className={`text-xs font-semibold ${over ? "text-rosa" : "text-verde"}`}>
            Total {total} de {duration || "—"} min
          </span>
        </div>
        {duration > 0 && (
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-mist">
            <div className={`h-full rounded-full ${over ? "bg-rosa" : "bg-verde"}`} style={{ width: `${Math.min(100, (total / duration) * 100)}%` }} />
          </div>
        )}
        {over && <p className="mb-3 text-xs text-rosa">La suma de las actividades supera la duración prevista en {total - duration} min.</p>}
        <ul className="space-y-2">
          {activities.map((a, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-white/75 px-4 py-2.5">
              <span className="rounded-full bg-sky-hint px-2.5 py-0.5 text-xs font-semibold">{a.phase}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{a.title}</span>
              <span className="text-xs text-slate-text">{a.minutes} min</span>
              <button type="button" aria-label="Quitar actividad" onClick={() => removeActivity(i)} className="grid h-7 w-7 place-items-center rounded-full text-slate-text hover:bg-mist">
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 grid grid-cols-[130px_1fr_90px_auto] gap-2">
          <Select value={phase} onChange={(e) => setPhase(e.target.value as Activity["phase"])}>
            {PHASES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <TextInput placeholder="Actividad (ej.: Warm-up: ruleta de preguntas)" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addActivity()} />
          <TextInput type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-label="Minutos" />
          <Button variant="secondary" className="h-10" onClick={addActivity}>
            Agregar
          </Button>
        </div>
      </section>

      <Field label="Cierre">
        <TextArea value={String(d.closing ?? "")} onChange={(e) => set("closing", e.target.value)} />
      </Field>
      <Field label="Recursos">
        <TextArea value={String(d.resources ?? "")} onChange={(e) => set("resources", e.target.value)} />
      </Field>
      <Field label="Observaciones">
        <TextArea value={String(d.observations ?? "")} onChange={(e) => set("observations", e.target.value)} />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            Exportar PDF
          </Button>
          <Button variant="secondary" disabled title="DOCX llega en la capa 2 (pendiente)">
            Exportar DOCX
          </Button>
        </div>
        <ComingSoon text="DOCX: pendiente" />
      </div>
      <ErrorNotice message={error} />
      <PrintablePlan name={String(d.name ?? "")} starts={String(d.starts_at ?? "")} duration={Number(d.duration_min ?? 0)} objectives={String(d.objectives ?? "")} contents={String(d.contents ?? "")} activities={activities} closing={String(d.closing ?? "")} resources={String(d.resources ?? "")} />
    </Card>
  );
}


/** Versión imprimible del plan: solo se ve al imprimir o guardar como PDF (sección 5.3). */
function PrintablePlan(props: { name: string; starts: string; duration: number; objectives: string; contents: string; activities: Activity[]; closing: string; resources: string }) {
  return (
    <div id="print-sheet" className="print-only">
      <div className="font-display text-xl font-semibold">{props.name || "Plan de clase"}</div>
      <div className="text-[11px]">
        {props.starts ? new Date(props.starts).toLocaleString("es") : ""}
        {props.duration ? ` · ${props.duration} min` : ""}
      </div>
      {props.objectives && <p className="mt-3"><strong>Objetivo:</strong> {props.objectives}</p>}
      {props.contents && <p className="mt-2"><strong>Contenidos:</strong> {props.contents}</p>}
      <ol className="mt-3 list-decimal pl-5">
        {props.activities.map((a, i) => (
          <li key={i}>
            <strong>{a.phase}</strong> · {a.title} ({a.minutes} min)
          </li>
        ))}
      </ol>
      {props.closing && <p className="mt-3"><strong>Cierre:</strong> {props.closing}</p>}
      {props.resources && <p className="mt-2"><strong>Recursos:</strong> {props.resources}</p>}
    </div>
  );
}
