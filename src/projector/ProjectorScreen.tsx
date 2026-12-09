import { Clock } from "lucide-react";
import { mmss } from "../lib/format";
import { useSessionView, useTimerMs } from "../lib/session";
import type { PublicView } from "../domain/types";

/** Colores de las cuatro opciones (sección 19.1, acentos). */
const OPTION_COLORS: Record<string, string> = { A: "bg-azul", B: "bg-naranja", C: "bg-verde", D: "bg-violeta" };

/**
 * Pantalla del proyector: solo muestra la vista pública que envía el backend.
 * No tiene barra de navegación ni controles (sección 3.3).
 */
export default function ProjectorScreen() {
  const view = useSessionView();
  const pub = view && view.role === "public" ? (view as PublicView) : null;
  const remaining = useTimerMs(pub?.timer);

  if (!pub) {
    return (
      <div className="app-bg grid h-screen w-screen place-items-center">
        <p className="font-display text-[clamp(1.5rem,3vw,3rem)] text-slate-text">Esperando la clase…</p>
      </div>
    );
  }

  const timerView = (
    <div className="flex items-center gap-2 rounded-full bg-tinta/85 px-6 py-2.5 text-white shadow-lg">
      <Clock size={26} strokeWidth={2} />
      <span className="font-display text-[clamp(1.4rem,2.2vw,2.4rem)] font-semibold tabular-nums">{mmss(remaining)}</span>
    </div>
  );

  // Temporizador sin preguntas: pantalla completa con el tiempo.
  if (!pub.question) {
    return (
      <div className="app-bg relative grid h-screen w-screen place-items-center overflow-hidden">
        <div className="absolute right-[4vw] top-[4vh]">{timerView}</div>
        <div className="font-display font-semibold tabular-nums text-tinta" style={{ fontSize: "clamp(8rem, 24vw, 22rem)", lineHeight: 1 }}>
          {mmss(remaining)}
        </div>
      </div>
    );
  }

  const q = pub.question;
  return (
    <div className="app-bg relative flex h-screen w-screen flex-col overflow-hidden px-[4vw] py-[4vh]">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-white/80 px-5 py-2 text-[clamp(0.9rem,1.2vw,1.25rem)] font-medium text-slate-text shadow-sm">
          Pregunta {pub.index + 1} de {pub.total}
        </span>
        {timerView}
      </div>

      <h1
        className="mx-auto mt-[4vh] max-w-[90vw] text-center font-display font-semibold leading-tight text-tinta"
        style={{ fontSize: "clamp(2rem, 4.4vw, 4.8rem)" }}
      >
        {q.prompt}
      </h1>

      <div className="mx-auto mt-[5vh] grid w-full max-w-[90vw] grid-cols-2 gap-[2.2vh]">
        {q.options.map((opt) => {
          const isCorrect = q.revealed && q.correctKey === opt.key;
          const faded = q.revealed && !isCorrect;
          return (
            <div
              key={opt.key}
              className={`glass flex items-center gap-[1.6vw] px-[2vw] py-[3.2vh] transition-opacity ${faded ? "opacity-40" : ""} ${
                isCorrect ? "ring-4 ring-verde" : ""
              }`}
            >
              <span
                className={`grid shrink-0 place-items-center rounded-2xl font-display font-semibold text-white ${OPTION_COLORS[opt.key] ?? "bg-slate-text"}`}
                style={{ width: "clamp(56px, 5vw, 96px)", height: "clamp(56px, 5vw, 96px)", fontSize: "clamp(1.4rem, 2.2vw, 2.4rem)" }}
              >
                {opt.key}
              </span>
              <span className="text-[clamp(1.5rem,2.6vw,2.8rem)] font-medium leading-snug text-tinta">{opt.text}</span>
              {isCorrect && <span className="ml-auto rounded-full bg-verde px-4 py-1.5 text-[clamp(0.9rem,1.2vw,1.2rem)] font-semibold text-white">Correcta</span>}
            </div>
          );
        })}
      </div>

      {q.revealed && q.explanation && (
        <p className="mx-auto mt-[3vh] max-w-[80vw] text-center text-[clamp(1.1rem,1.7vw,1.8rem)] text-slate-text">{q.explanation}</p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-center gap-[1.4vw] pt-[3vh]">
        {pub.teams.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-white/90 px-[1.6vw] py-[1.2vh] shadow-sm">
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />
            <span className="text-[clamp(0.9rem,1.3vw,1.4rem)] text-slate-text">{t.name}</span>
            <span className="font-display text-[clamp(1.4rem,2.2vw,2.4rem)] font-semibold text-tinta tabular-nums">{t.points}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
