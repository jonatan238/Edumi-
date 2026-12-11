import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { planDocument, saveDocx } from "../../lib/docx";
import { db, errorText, type Row } from "../../lib/db";
import { fromLocalInput, parseJson, toLocalInput } from "../../lib/format";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { EVENT_CATEGORIES, EventDialog } from "../shared/EventDialog";
import { Button, Card, Empty, ErrorNotice, Field, Modal, PageHeader, SaveBadge, Select, TextArea, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";

interface Activity {
  phase: "Inicio" | "Desarrollo" | "Cierre";
  title: string;
  minutes: number;
}

const PHASES: Activity["phase"][] = ["Inicio", "Desarrollo", "Cierre"];
const CATEGORY_TONE: Record<string, string> = {
  clase: "bg-sky-hint/80 text-tinta",
  actividad: "bg-sky-hint text-tinta",
  materia: "bg-mist text-tinta",
  entrega: "bg-rosa/12 text-tinta",
  examen: "bg-rosa/15 text-tinta",
  personal: "bg-white text-tinta border border-mist",
};
const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/** Planificador: semana de clases y eventos, y planificaciones con su constructor (sección 5.2). */
export default function PlanificadorPage({ params }: PageProps) {
  const events = useTable("calendar_events");
  const templates = useTable("lesson_templates");
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const plans = useTable("lesson_plans");
  const courses = useTable("courses");
  const units = useTable("units");
  const [monthOffset, setMonthOffset] = useState(0);
  const [planId, setPlanId] = useState<string | null>(params.get("plan"));
  const [editing, setEditing] = useState<{ open: boolean; event: Row | null; day?: Date }>({ open: false, event: null });
  const [error, setError] = useState<string | null>(null);

  const firstOfMonth = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);
  const month = firstOfMonth.getMonth();
  const monthTitle = new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(firstOfMonth);

  // Cuadrícula que empieza el lunes de la semana del día 1 (42 celdas; se muestran 5 o 6 semanas).
  const gridDays = useMemo(() => {
    const start = new Date(firstOfMonth);
    start.setDate(1 - ((firstOfMonth.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [firstOfMonth]);
  const weeks = gridDays.some((d, i) => i >= 35 && d.getMonth() === month) ? 6 : 5;
  const todayKey = new Date().toDateString();

  const eventsByDay = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const e of events.rows) {
      const key = new Date(String(e.starts_at)).toDateString();
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    for (const list of map.values()) list.sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
    return map;
  }, [events.rows]);

  const plan = plans.rows.find((p) => p.id === planId) ?? plans.rows[0];

  const useTemplate = async (t: Row) => {
    try {
      const structure = parseJson<Record<string, unknown>>(t.structure, {});
      const row = await db.create("lesson_plans", { ...structure, name: String(t.name) });
      setPlanId(row.id);
      setTemplatesOpen(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const createPlan = async () => {
    try {
      const row = await db.create("lesson_plans", { name: "Nueva planificación", duration_min: 40, activities: "[]" });
      setPlanId(row.id);
    } catch (e) {
      setError(errorText(e));
    }
  };


  return (
    <>
      <PageHeader title="Planificador" subtitle="Tocá un día para agregar un evento, o un evento para editarlo" actions={
        <>
          <Button variant="secondary" onClick={() => setTemplatesOpen(true)} data-tutorial="plan-plantillas">
            Plantillas
          </Button>
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ open: true, event: null })} data-tutorial="plan-nuevo-evento">
            Nuevo evento
          </Button>
        </>
      } />
      <ErrorNotice message={error} />

      <div className="mt-4 grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Card className="p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Mes anterior" onClick={() => setMonthOffset((m) => m - 1)}>
                <ChevronLeft size={16} />
              </Button>
              <span className="min-w-[8rem] text-center font-display text-base font-semibold capitalize sm:min-w-[11rem]">{monthTitle}</span>
              <Button variant="secondary" className="h-9 w-9 px-0" aria-label="Mes siguiente" onClick={() => setMonthOffset((m) => m + 1)}>
                <ChevronRight size={16} />
              </Button>
            </div>
            <Button variant="ghost" className="h-9" onClick={() => setMonthOffset(0)}>
              Hoy
            </Button>
          </div>
          <div className="mb-1.5 grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 text-center text-xs font-semibold text-slate-text sm:gap-1.5 sm:text-xs">
            {DAY_NAMES.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 sm:gap-1.5" data-tutorial="plan-calendario">
            {gridDays.slice(0, weeks * 7).map((day) => {
              const inMonth = day.getMonth() === month;
              const isToday = day.toDateString() === todayKey;
              const list = eventsByDay.get(day.toDateString()) ?? [];
              const time = (e: Row) => new Date(String(e.starts_at)).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
              return (
                <div
                  key={day.toISOString()}
                  className={`flex min-h-[64px] min-w-0 flex-col rounded-xl p-1 sm:min-h-[104px] sm:p-1.5 ${isToday ? "bg-white ring-2 ring-azul/50" : inMonth ? "bg-white/70" : "bg-white/30"}`}
                >
                  <button
                    type="button"
                    onClick={() => setEditing({ open: true, event: null, day })}
                    aria-label={`Nuevo evento el ${day.getDate()}`}
                    className={`mb-1 w-full px-1 text-left text-xs ${inMonth ? "font-display font-semibold text-tinta" : "text-slate-text/70"}`}
                  >
                    {day.getDate()}
                  </button>
                  <div className="flex flex-wrap gap-0.5 sm:hidden">
                    {list.slice(0, 4).map((e) => (
                      <span key={e.id} className="h-1.5 w-1.5 rounded-full bg-azul" />
                    ))}
                  </div>
                  <div className="hidden space-y-1 sm:block">
                    {list.slice(0, 3).map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => setEditing({ open: true, event: e })}
                        title={`${time(e)} · ${String(e.title)}`}
                        className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-xs transition hover:brightness-95 ${CATEGORY_TONE[String(e.category)] ?? ""}`}
                      >
                        {time(e)} {String(e.title)}
                      </button>
                    ))}
                    {list.length > 3 && <span className="block px-1 text-xs text-slate-text">+{list.length - 3} más</span>}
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
              <div>
                <span className="section-label">Planificaciones</span>
                <p className="mt-0.5 text-xs text-slate-text">Cada una es el plan de una clase: objetivos, contenidos y actividades con sus tiempos.</p>
              </div>
              <Button variant="soft" className="h-8" icon={<Plus size={14} />} onClick={createPlan} data-tutorial="plan-nueva">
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

      <Modal open={templatesOpen} title="Plantillas de clase" onClose={() => setTemplatesOpen(false)}>
        <p className="mb-3 text-xs text-slate-text">
          Una plantilla guarda la estructura de una clase para reutilizarla. «Usar» crea una planificación nueva a partir de ella.
        </p>
        {templates.rows.length === 0 ? (
          <Empty>Todavía no hay plantillas. Abrí una planificación y tocá «Guardar como plantilla».</Empty>
        ) : (
          <ul className="space-y-2">
            {templates.rows.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 px-3 py-2">
                <span className="min-w-0 truncate text-sm font-semibold">{String(t.name)}</span>
                <div className="flex shrink-0 gap-2">
                  <Button variant="soft" className="h-7" onClick={() => void useTemplate(t)}>Usar</Button>
                  <Button variant="ghost" className="h-7" onClick={() => void db.trash("lesson_templates", String(t.id)).catch((e) => setError(errorText(e)))}>Quitar</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrorNotice message={error} />
      </Modal>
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
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const d = draft ?? plan;
  const activities = parseJson<Activity[]>(d.activities, []);
  const total = activities.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
  const duration = Number(d.duration_min) || 0;
  const over = duration > 0 && total > duration;
  const courseUnits = units.filter((u) => u.course_id === d.course_id);

  const exportDocx = async () => {
    setNotice(null);
    try {
      const path = await saveDocx(String(d.name || "plan-de-clase"), planDocument({
        name: String(d.name ?? ""),
        starts: String(d.starts_at ?? ""),
        duration: Number(d.duration_min ?? 0),
        objectives: String(d.objectives ?? ""),
        contents: String(d.contents ?? ""),
        activities,
        closing: String(d.closing ?? ""),
        resources: String(d.resources ?? ""),
        observations: String(d.observations ?? ""),
      }));
      if (path) setNotice({ ok: true, text: "Word guardado." });
    } catch (e) {
      setNotice({ ok: false, text: errorText(e) });
    }
  };

  const saveTemplate = async () => {
    setNotice(null);
    try {
      const structure = {
        level: d.level ?? "",
        objectives: d.objectives ?? "",
        contents: d.contents ?? "",
        duration_min: d.duration_min ?? 40,
        activities: d.activities ?? "[]",
        opening: d.opening ?? "",
        development: d.development ?? "",
        closing: d.closing ?? "",
        resources: d.resources ?? "",
        observations: d.observations ?? "",
      };
      await db.create("lesson_templates", { name: String(d.name ?? "Plantilla"), structure: JSON.stringify(structure) });
      setNotice({ ok: true, text: "Plantilla guardada." });
    } catch (e) {
      setNotice({ ok: false, text: errorText(e) });
    }
  };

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
          <span className={`text-xs font-semibold ${over ? "text-rosa-texto" : "text-verde-texto"}`}>
            Total {total} de {duration || "—"} min
          </span>
        </div>
        {duration > 0 && (
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-mist">
            <div className={`h-full rounded-full ${over ? "bg-rosa" : "bg-verde"}`} style={{ width: `${Math.min(100, (total / duration) * 100)}%` }} />
          </div>
        )}
        {over && <p className="mb-3 text-xs text-rosa-texto">La suma de las actividades supera la duración prevista en {total - duration} min.</p>}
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
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[130px_minmax(0,1fr)_90px_auto]">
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
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            Exportar PDF
          </Button>
          <Button variant="secondary" onClick={() => void exportDocx()}>
            Exportar DOCX
          </Button>
          <Button variant="ghost" onClick={() => void saveTemplate()}>
            Guardar como plantilla
          </Button>
        </div>
        {notice && <span className={`text-xs ${notice.ok ? "text-verde-texto" : "text-rosa-texto"}`}>{notice.text}</span>}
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
      <div className="text-xs">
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
