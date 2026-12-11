import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ClipboardList, Dices, Gamepad2, GraduationCap, Play, Timer } from "lucide-react";
import { useTable } from "../../lib/hooks";
import { windowsUserName } from "../../lib/profile";
import { greeting, longDate, shortDate, shortDateTime } from "../../lib/format";
import { Button, Card, Chip, Empty, Stat } from "../../ui";
import { PrimerosPasos } from "./PrimerosPasos";
import { TutorialLink } from "../../shell/tutorial/TutorialLink";
import type { PageProps } from "../../shell/types";
import type { Row } from "../../lib/db";

const DAY = 24 * 60 * 60 * 1000;

/** Inicio: resumen de los demás módulos, sin registros propios (sección 5.1). */
export default function InicioPage({ navigate }: PageProps) {
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(() => {
    void windowsUserName().then(setUserName);
  }, []);
  const events = useTable("calendar_events");
  const tasks = useTable("tasks");
  const evaluations = useTable("evaluations");
  const games = useTable("games");
  const plans = useTable("lesson_plans");

  const now = new Date();
  const startOfWeek = useMemo(() => {
    const d = new Date(now);
    const day = (d.getDay() + 6) % 7; // lunes = 0
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day);
    return d.getTime();
  }, [now.toDateString()]);
  const endOfWeek = startOfWeek + 7 * DAY;
  const nowMs = Date.now();

  const upcomingClasses = events.rows
    .filter((e) => e.category === "clase" && Date.parse(String(e.starts_at)) >= nowMs - DAY / 2)
    .sort((a, b) => Date.parse(String(a.starts_at)) - Date.parse(String(b.starts_at)))
    .slice(0, 5);
  const classesThisWeek = events.rows.filter((e) => {
    const t = Date.parse(String(e.starts_at));
    return e.category === "clase" && t >= startOfWeek && t < endOfWeek;
  }).length;

  const pendingTasks = tasks.rows
    .filter((t) => t.status !== "hecha")
    .sort((a, b) => String(a.due_date ?? "9999").localeCompare(String(b.due_date ?? "9999")));
  const deliveriesSoon = pendingTasks.filter((t) => t.due_date && Date.parse(String(t.due_date)) - nowMs < 7 * DAY).length;

  const nextExam = evaluations.rows
    .filter((e) => Date.parse(String(e.date)) >= nowMs - DAY)
    .sort((a, b) => Date.parse(String(a.date)) - Date.parse(String(b.date)))[0];

  const recent = useMemo<{ key: string; title: string; meta: string; when: string; page: string }[]>(() => {
    const list: { key: string; title: string; meta: string; when: string; page: string; t: number }[] = [];
    const push = (rows: Row[], pick: (r: Row) => { title: string; meta: string }, page: string, prefix: string) =>
      rows.forEach((r) => {
        const p = pick(r);
        list.push({ key: `${prefix}-${r.id}`, ...p, when: String(r.updated_at), page, t: Date.parse(String(r.updated_at)) || 0 });
      });
    push(games.rows, (g) => ({ title: String(g.name), meta: String(g.game_type) }), "juegos", "g");
    push(plans.rows, (p) => ({ title: String(p.name), meta: "Planificación" }), "planificador", "p");
    return list.sort((a, b) => b.t - a.t).slice(0, 4);
  }, [games.rows, plans.rows]);

  const quick = [
    { label: "Ruleta", icon: Dices, page: "ruleta", tone: "bg-verde/15 text-verde-texto" },
    { label: "Trivia", icon: Gamepad2, page: "juegos", tone: "bg-sky-hint text-azul-texto" },
    { label: "Temporizador", icon: Timer, page: "modo-clase", tone: "bg-verde/15 text-verde-texto" },
    { label: "Modo clase", icon: Play, page: "modo-clase", tone: "bg-azul/15 text-azul-texto" },
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-tinta">{greeting(now)}, {userName ?? "profe"}</h1>
          <p className="mt-2 text-sm text-slate-text">
            {longDate(now)}
            {upcomingClasses[0] && <> · Próxima clase: {shortDateTime(String(upcomingClasses[0].starts_at))}</>}
          </p>
        </div>
        <Button variant="primary" icon={<Play size={15} fill="currentColor" />} onClick={() => navigate("modo-clase")}>
          Abrir modo clase
        </Button>
      </div>

      <PrimerosPasos navigate={navigate} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat value={classesThisWeek} label="Clases esta semana" />
        <Stat value={pendingTasks.length} label="Tareas pendientes" />
        <Stat value={deliveriesSoon} label="Entregas próximas" extra="En los próximos 7 días" />
        <Stat
          value={nextExam ? shortDate(String(nextExam.date)) : "—"}
          label={nextExam ? String(nextExam.title) : "Sin exámenes próximos"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="section-label mb-4">Próximas clases</div>
          {upcomingClasses.length === 0 ? (
            <Empty>No hay clases cargadas. Podés agregarlas desde Planificador.</Empty>
          ) : (
            <ul className="divide-y divide-mist/80">
              {upcomingClasses.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-hint text-azul-texto">
                      <GraduationCap size={18} />
                    </span>
                    <span className="font-medium">{String(e.title)}</span>
                  </span>
                  <span className="text-sm text-slate-text">{shortDateTime(String(e.starts_at))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card tutorial="inicio-accesos">
          <div className="section-label mb-4">Accesos rápidos</div>
          <div className="grid grid-cols-2 gap-3">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => navigate(q.page)}
                className="flex items-center gap-3 rounded-2xl bg-white/75 p-4 text-left transition hover:bg-white"
              >
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${q.tone}`}>
                  <q.icon size={18} />
                </span>
                <span className="text-sm font-semibold">{q.label}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <div className="section-label mb-4 flex items-center gap-2">
            <ClipboardList size={14} /> Pendientes de la facultad
          </div>
          {pendingTasks.length === 0 ? (
            <Empty>No hay tareas pendientes.</Empty>
          ) : (
            <ul className="space-y-2">
              {pendingTasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 px-4 py-3">
                  <span className="text-sm font-medium">{String(t.title)}</span>
                  <span className="flex items-center gap-2">
                    <Chip tone={t.priority === "alta" ? "rose" : t.priority === "baja" ? "mist" : "blue"}>{String(t.priority ?? "media")}</Chip>
                    <span className="text-xs text-slate-text">{shortDate(t.due_date as string | null)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="section-label mb-4 flex items-center gap-2">
            <CalendarClock size={14} /> Recientes
          </div>
          {recent.length === 0 ? (
            <Empty>Todavía no hay trabajo reciente.</Empty>
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => navigate(r.page)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/70 px-4 py-3 text-left hover:bg-white"
                  >
                    <span className="truncate text-sm font-medium">{r.title}</span>
                    <Chip tone="mist">{r.meta}</Chip>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <TutorialLink />
    </>
  );
}
