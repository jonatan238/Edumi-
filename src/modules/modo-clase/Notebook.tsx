import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Eye, EyeOff, Monitor, Pause, Play, RotateCcw, Undo2, X } from "lucide-react";
import { errorText } from "../../lib/db";
import { mmss } from "../../lib/format";
import { closeProjector, endSession, listMonitors, openProjector, sendCommand, useTimerMs } from "../../lib/session";
import type { MonitorInfo, TeacherView } from "../../domain/types";
import { Button, Card, Chip, ErrorNotice, Select } from "../../ui";
import { LiveStrip } from "./LiveStrip";

const OPTION_COLORS: Record<string, string> = { A: "bg-azul", B: "bg-naranja", C: "bg-verde", D: "bg-violeta" };

interface Props {
  view: TeacherView;
  navigate: (to: string) => void;
}

/** Vista de la docente: respuestas visibles, puntaje editable y controles (sección 3.3). */
export function Notebook({ view, navigate }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [monitor, setMonitor] = useState(0);
  const remaining = useTimerMs(view.timer);
  const isTimerOnly = view.kind === "temporizador";
  const q = view.question;

  useEffect(() => {
    listMonitors()
      .then((list) => {
        setMonitors(list);
        const secondary = list.findIndex((m) => !m.primary);
        setMonitor(secondary >= 0 ? secondary : 0);
      })
      .catch(() => setMonitors([]));
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const cmd = (command: Parameters<typeof sendCommand>[0]) => run(() => sendCommand(command));

  // Atajos: ← → navegan, Espacio revela, Ctrl+Z deshace, P pausa o inicia el tiempo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (view.canUndo) void cmd({ action: "undo" });
        return;
      }
      if (e.key === "ArrowRight") void cmd({ action: "next" });
      else if (e.key === "ArrowLeft") void cmd({ action: "prev" });
      else if (e.key === " ") {
        e.preventDefault();
        void cmd({ action: "toggleReveal" });
      } else if (e.key.toLowerCase() === "p") {
        void cmd({ action: view.timer.running ? "timerPause" : "timerStart" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // cmd cambia en cada render; los atajos siempre usan el estado actual de `view`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.canUndo, view.timer.running]);

  const timerRatio = view.timer.durationMs > 0 ? Math.max(0, Math.min(1, remaining / view.timer.durationMs)) : 0;

  const timerCard = (
    <Card className="p-5">
      <div className="section-label mb-2 flex items-center gap-2">
        <Clock size={14} /> {view.timer.stopwatch ? "Cronómetro" : "Temporizador"}
      </div>
      <div className="font-display text-[clamp(2.2rem,3.4vw,3rem)] font-semibold tabular-nums text-tinta">{mmss(remaining)}</div>
      {view.timer.durationMs > 0 && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-mist">
          <div className="h-full rounded-full bg-azul transition-[width]" style={{ width: `${timerRatio * 100}%` }} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="h-9"
          icon={view.timer.running ? <Pause size={14} /> : <Play size={14} />}
          onClick={() => cmd({ action: view.timer.running ? "timerPause" : "timerStart" })}
        >
          {view.timer.running ? "Pausar" : "Iniciar"}
        </Button>
        {!view.timer.stopwatch && (
          <Button variant="secondary" className="h-9" onClick={() => cmd({ action: "timerAdd", secs: 10 })}>
            +10 s
          </Button>
        )}
        <Button variant="ghost" className="h-9" icon={<RotateCcw size={14} />} onClick={() => cmd({ action: "timerReset" })}>
          Reiniciar
        </Button>
      </div>
    </Card>
  );

  const projectorCard = (
    <Card className="p-5">
      <div className="section-label mb-3 flex items-center gap-2">
        <Monitor size={14} /> Proyector
      </div>
      {monitors.length > 0 && (
        <Select value={monitor} onChange={(e) => setMonitor(Number(e.target.value))} aria-label="Monitor del proyector">
          {monitors.map((m) => (
            <option key={m.index} value={m.index}>
              {m.name} · {m.width}×{m.height}
            </option>
          ))}
        </Select>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="primary" className="h-9" onClick={() => run(() => openProjector(monitor))}>
          Abrir en proyector
        </Button>
        <Button variant="ghost" className="h-9" icon={<X size={14} />} onClick={() => run(() => closeProjector())}>
          Cerrar
        </Button>
      </div>
    </Card>
  );

  const endButton = (
    <Button
      variant="secondary"
      className="h-9"
      onClick={() => {
        if (window.confirm("¿Terminar la sesión? El estado de la actividad se pierde.")) {
          run(async () => {
            await endSession();
          });
        }
      }}
    >
      Salir
    </Button>
  );

  if (isTimerOnly || !q) {
    return (
      <>
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">Modo clase · Temporizador</h1>
            <p className="mt-1 text-sm text-slate-text">Lo que ves acá no aparece en el proyector.</p>
          </div>
          <div className="flex gap-2">{endButton}</div>
        </header>
        <LiveStrip active title="Temporizador" detail={`Quedan ${mmss(remaining)}`} />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="grid min-h-[420px] place-items-center p-8">
            <div className="font-display text-[clamp(6rem,14vw,12rem)] font-semibold leading-none tabular-nums">{mmss(remaining)}</div>
          </Card>
          <div className="space-y-6">
            {timerCard}
            {projectorCard}
          </div>
        </div>
        <div className="mt-4">
          <ErrorNotice message={error} />
        </div>
      </>
    );
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Modo clase · {view.name}</h1>
          <p className="mt-1 text-sm text-slate-text">Lo que ves acá no aparece en el proyector.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="h-9" onClick={() => navigate("juegos")}>
            Juegos
          </Button>
          {endButton}
        </div>
      </header>

      <LiveStrip active title={view.name} detail={`Pregunta ${view.index + 1} de ${view.total}`} />
      <div className="grid gap-6 xl:grid-cols-[250px_1fr_300px]">
        <Card className="p-4">
          <div className="section-label mb-3 px-2">Preguntas</div>
          <ol className="max-h-[62vh] space-y-1 overflow-y-auto scroll-thin">
            {view.questions.map((item, i) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => cmd({ action: "goTo", index: i })}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    i === view.index ? "bg-sky-hint font-semibold text-tinta" : "text-slate-text hover:bg-white/70"
                  }`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${i < view.index ? "bg-verde" : i === view.index ? "bg-azul" : "bg-silver"}`} />
                  <span className="truncate">
                    {i + 1}. {item.prompt}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="flex flex-col p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="section-label">
              Pregunta {view.index + 1} de {view.total}
            </span>
            <Chip tone="mist">Oculta en el proyector</Chip>
          </div>
          <h2 className="font-display text-[clamp(1.4rem,2vw,2rem)] font-semibold leading-snug">{q.prompt}</h2>
          <ul className="mt-6 space-y-3">
            {q.options.map((opt) => {
              const isCorrect = q.correctKey === opt.key;
              return (
                <li
                  key={opt.key}
                  className={`flex items-center gap-4 rounded-2xl border px-4 py-3 transition ${
                    isCorrect ? "border-azul/40 bg-sky-hint/60" : "border-mist bg-white/70"
                  }`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-semibold text-white ${OPTION_COLORS[opt.key] ?? "bg-slate-text"}`}>
                    {opt.key}
                  </span>
                  <span className="text-base">{opt.text}</span>
                  {isCorrect && <Chip tone="tinta" className="ml-auto">✓ Correcta</Chip>}
                </li>
              );
            })}
          </ul>
          {q.explanation && <p className="mt-5 text-sm text-slate-text">{q.explanation}</p>}

          <div className="mt-auto flex flex-wrap items-center justify-center gap-2 pt-8">
            <Button variant="secondary" icon={<ChevronLeft size={16} />} disabled={view.index === 0} onClick={() => cmd({ action: "prev" })}>
              Anterior
            </Button>
            <Button variant="soft" icon={view.revealed ? <EyeOff size={16} /> : <Eye size={16} />} onClick={() => cmd({ action: "toggleReveal" })}>
              {view.revealed ? "Ocultar respuesta" : "Revelar respuesta"}
            </Button>
            <Button variant="primary" disabled={view.index >= view.total - 1} onClick={() => cmd({ action: "next" })}>
              <span className="flex items-center gap-1">
                Siguiente <ChevronRight size={16} />
              </span>
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          {timerCard}
          <Card className="p-5">
            <div className="section-label mb-3">Marcador</div>
            <ul className="space-y-2">
              {view.teams.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/70 px-3 py-2">
                  <span className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                    {t.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Restar punto a ${t.name}`}
                      onClick={() => cmd({ action: "score", team: t.id, delta: -1 })}
                      className="grid h-8 w-8 place-items-center rounded-full bg-mist text-tinta hover:bg-silver/60"
                    >
                      −1
                    </button>
                    <span className="w-10 text-center font-display text-xl font-semibold tabular-nums">{t.points}</span>
                    <button
                      type="button"
                      aria-label={`Sumar punto a ${t.name}`}
                      onClick={() => cmd({ action: "score", team: t.id, delta: 1 })}
                      className="grid h-8 w-8 place-items-center rounded-full bg-slate-text text-white hover:bg-tinta"
                    >
                      +1
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <Button variant="secondary" className="mt-3 w-full" icon={<Undo2 size={15} />} disabled={!view.canUndo} onClick={() => cmd({ action: "undo" })}>
              Deshacer último punto
            </Button>
          </Card>
          {projectorCard}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-text">
        <span>←/→ navegar · Espacio revelar · P pausar tiempo · Ctrl+Z deshacer</span>
      </div>
      <div className="mt-3">
        <ErrorNotice message={error} />
      </div>
    </>
  );
}
