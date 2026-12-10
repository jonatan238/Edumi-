import { createContext, useCallback, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Compass } from "lucide-react";
import { Button, Modal } from "../../ui";
import type { PageId } from "../routes";
import { TUTORIAL_STEPS } from "./steps";
import "./tutorial.css";

/** "" = nunca se ofreció; "omitido" = se saltó o se rechazó; "completado" = se recorrió entero. */
export type TutorialEstado = "" | "omitido" | "completado";

interface TutorialApi {
  start: () => void;
  active: boolean;
  estado: TutorialEstado;
}

const TutorialContext = createContext<TutorialApi>({ start: () => undefined, active: false, estado: "" });

/** Acceso al tutorial desde cualquier pantalla (por ejemplo, la tarjeta de Inicio). */
export const useTutorial = () => useContext(TutorialContext);

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Props {
  children: ReactNode;
  page: PageId;
  navigate: (to: string) => void;
  /** null mientras las preferencias todavía no cargaron: no se muestra el aviso. */
  estado: TutorialEstado | null;
  onEstado: (estado: TutorialEstado) => void;
}

/** Recorre el tutorial sobre la app: lleva a cada pantalla, ilumina el botón y explica. */
export function TutorialProvider({ children, page, navigate, estado, onEstado }: Props) {
  const [index, setIndex] = useState<number | null>(null);
  const active = index !== null;
  const start = useCallback(() => setIndex(0), []);
  const api = useMemo<TutorialApi>(() => ({ start, active, estado: estado ?? "" }), [start, active, estado]);

  const finish = (result: "omitido" | "completado") => {
    setIndex(null);
    onEstado(result);
  };

  return (
    <TutorialContext.Provider value={api}>
      {children}
      {index !== null && (
        <TutorialOverlay
          index={index}
          page={page}
          navigate={navigate}
          onMove={(delta) => setIndex((i) => (i === null ? null : Math.min(TUTORIAL_STEPS.length - 1, Math.max(0, i + delta))))}
          onFinish={finish}
        />
      )}
      <Modal
        open={estado === "" && !active}
        title="¿Querés hacer un tutorial?"
        onClose={() => onEstado("omitido")}
        footer={
          <>
            <Button variant="secondary" onClick={() => onEstado("omitido")}>
              Ahora no
            </Button>
            <Button variant="primary" icon={<Compass size={13} />} onClick={start}>
              Hacer el tutorial
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-text">
          Te muestro para qué sirve cada pantalla y cada botón, con explicaciones cortas. Podés saltearlo cuando quieras.
          Si no lo hacés ahora, lo encontrás en Inicio.
        </p>
      </Modal>
    </TutorialContext.Provider>
  );
}

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** Coloca la tarjeta debajo del elemento; si no entra, arriba. Sin elemento, queda en el centro. */
function placeCard(rect: Box | null): CSSProperties {
  if (!rect) return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  const width = 340;
  const height = 220;
  const margin = 16;
  const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, margin), window.innerWidth - width - margin);
  const below = rect.top + rect.height + 20;
  if (below + height < window.innerHeight - margin) return { top: below, left };
  return { top: Math.max(margin, rect.top - height - 20), left };
}

const PAD = 8;

/** Cuatro paneles oscuros alrededor del elemento y un anillo celeste sobre él. */
function Spotlight({ rect }: { rect: Box }) {
  const top = rect.top - PAD;
  const left = rect.left - PAD;
  const width = rect.width + PAD * 2;
  const height = rect.height + PAD * 2;
  return (
    <>
      <div className="tutorial-panel" style={{ top: 0, left: 0, width: "100%", height: Math.max(0, top) }} />
      <div className="tutorial-panel" style={{ top: top + height, left: 0, width: "100%", bottom: 0 }} />
      <div className="tutorial-panel" style={{ top, left: 0, width: Math.max(0, left), height }} />
      <div className="tutorial-panel" style={{ top, left: left + width, right: 0, height }} />
      <div className="tutorial-ring" style={{ top, left, width, height }} />
    </>
  );
}

function TutorialOverlay({
  index,
  page,
  navigate,
  onMove,
  onFinish,
}: {
  index: number;
  page: PageId;
  navigate: (to: string) => void;
  onMove: (delta: number) => void;
  onFinish: (result: "omitido" | "completado") => void;
}) {
  const step = TUTORIAL_STEPS[index];
  const last = index === TUTORIAL_STEPS.length - 1;
  const [rect, setRect] = useState<Box | null>(null);

  // Lleva a la pantalla del paso.
  useEffect(() => {
    if (step.page !== page) navigate(step.page);
    // Solo cuando cambia el paso: si el usuario navega por su cuenta, el tutorial no lo pelea.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Busca el elemento a iluminar: puede tardar unos cuadros en aparecer tras cambiar de pantalla.
  useEffect(() => {
    let frame = 0;
    let timer = 0;
    let tries = 0;
    let cancelled = false;
    const find = () => {
      if (cancelled) return;
      const el = step.target ? document.querySelector(`[data-tutorial="${step.target}"]`) : null;
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        setRect(boxOf(el));
        // Tras el desplazamiento suave, se vuelve a medir.
        timer = window.setTimeout(() => {
          if (!cancelled) setRect(boxOf(el));
        }, 500);
      } else if (step.target && tries < 60) {
        tries += 1;
        frame = requestAnimationFrame(find);
      } else {
        setRect(null);
      }
    };
    setRect(null);
    frame = requestAnimationFrame(find);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [index, step.page, step.target]);

  // Si la ventana cambia de tamaño o la pantalla se desplaza, el recorte sigue al elemento.
  useEffect(() => {
    const follow = () => {
      if (!step.target) return;
      const el = document.querySelector(`[data-tutorial="${step.target}"]`);
      if (el) setRect(boxOf(el));
    };
    window.addEventListener("resize", follow);
    document.addEventListener("scroll", follow, true);
    return () => {
      window.removeEventListener("resize", follow);
      document.removeEventListener("scroll", follow, true);
    };
  }, [step.target]);

  // Teclado: Esc saltea, flechas recorren.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFinish("omitido");
      if (e.key === "ArrowRight") onMove(1);
      if (e.key === "ArrowLeft") onMove(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFinish, onMove]);

  return (
    <div className="tutorial-root" role="dialog" aria-modal="true" aria-label="Tutorial de Edumi">
      {rect ? <Spotlight rect={rect} /> : <div className="tutorial-dim" />}
      <div key={index} className="glass tutorial-card" style={placeCard(rect)}>
        <div className="flex items-center justify-between gap-3">
          <span className="section-label">
            Paso {index + 1} de {TUTORIAL_STEPS.length}
          </span>
          <Button variant="ghost" className="h-7 px-2 text-[12px]" onClick={() => onFinish("omitido")}>
            Saltear
          </Button>
        </div>
        <h3 className="mt-2 font-display text-base font-semibold text-tinta">{step.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-text">{step.text}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden>
            {TUTORIAL_STEPS.map((_, i) => (
              <span key={i} className={`tutorial-dot ${i === index ? "is-on" : ""}`} />
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={index === 0} icon={<ArrowLeft size={13} />} onClick={() => onMove(-1)}>
              Atrás
            </Button>
            <Button variant="primary" icon={last ? <Check size={13} /> : <ArrowRight size={13} />} onClick={() => (last ? onFinish("completado") : onMove(1))}>
              {last ? "Terminar" : "Siguiente"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
