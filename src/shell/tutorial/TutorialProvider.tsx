import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

/** Acceso al tutorial desde cualquier pantalla (por ejemplo, el enlace al pie de Inicio). */
export const useTutorial = () => useContext(TutorialContext);

/** Recuadro del elemento iluminado, en coordenadas de ventana, con el radio de sus esquinas. */
interface Spot {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

const PAD = 8;
const CARD_W = 340;
const MARGIN = 16;
const GAP = 16;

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
          Si no lo hacés ahora, lo encontrás al pie de Inicio.
        </p>
      </Modal>
    </TutorialContext.Provider>
  );
}

function spotOf(el: Element): Spot {
  const r = el.getBoundingClientRect();
  const own = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return {
    top: r.top - PAD,
    left: r.left - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
    radius: Math.min(own, 24) + PAD,
  };
}

/** Coloca la tarjeta debajo del elemento; si no entra, arriba. Sin elemento, queda en el centro. */
function placeCard(spot: Spot | null, cardH: number): CSSProperties {
  if (!spot) return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  const left = Math.min(Math.max(spot.left + spot.width / 2 - CARD_W / 2, MARGIN), window.innerWidth - CARD_W - MARGIN);
  const below = spot.top + spot.height + GAP;
  if (below + cardH <= window.innerHeight - MARGIN) return { top: below, left };
  const above = spot.top - cardH - GAP;
  if (above >= MARGIN) return { top: above, left };
  return { top: Math.max(MARGIN, window.innerHeight - cardH - MARGIN), left };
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
  const [spot, setSpot] = useState<Spot | null>(null);
  const [ready, setReady] = useState(false);
  const [cardH, setCardH] = useState(200);
  const cardRef = useRef<HTMLDivElement>(null);

  // Lleva a la pantalla del paso. Solo cuando cambia el paso: si el usuario navega solo, el tutorial no lo pelea.
  useEffect(() => {
    if (step.page !== page) navigate(step.page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Mide el elemento del paso antes de pintar. Si todavía no existe en la pantalla nueva, reintenta unos cuadros.
  useLayoutEffect(() => {
    let frame = 0;
    let tries = 0;
    let cancelled = false;
    setReady(false);
    setSpot(null);
    const find = () => {
      if (cancelled) return;
      if (!step.target) {
        setReady(true);
        return;
      }
      const el = document.querySelector(`[data-tutorial="${step.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        const visible = r.top >= 0 && r.bottom <= window.innerHeight;
        // Desplazamiento instantáneo: uno animado movería el recuadro mientras se mide.
        if (!visible) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
        setSpot(spotOf(el));
        setReady(true);
        return;
      }
      if (tries < 60) {
        tries += 1;
        frame = requestAnimationFrame(find);
      } else {
        setReady(true);
      }
    };
    find();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [index, step.page, step.target]);

  // Si la ventana cambia de tamaño o la pantalla se desplaza, el recuadro sigue al elemento.
  useEffect(() => {
    if (!step.target) return;
    const follow = () => {
      const el = document.querySelector(`[data-tutorial="${step.target}"]`);
      if (el) setSpot(spotOf(el));
    };
    window.addEventListener("resize", follow);
    document.addEventListener("scroll", follow, true);
    return () => {
      window.removeEventListener("resize", follow);
      document.removeEventListener("scroll", follow, true);
    };
  }, [index, step.target]);

  // Altura real de la tarjeta, para ubicarla sin que tape el elemento.
  useLayoutEffect(() => {
    if (cardRef.current && cardRef.current.offsetHeight !== cardH) setCardH(cardRef.current.offsetHeight);
  });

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
      {/* La máscara deja un hueco con esquinas redondeadas sobre el elemento; el resto se oscurece. */}
      <svg className="tutorial-dim" width="100%" height="100%" aria-hidden>
        <defs>
          <mask id="tutorial-hole">
            <rect width="100%" height="100%" fill="#ffffff" />
            {spot && (
              <rect x={spot.left} y={spot.top} width={spot.width} height={spot.height} rx={spot.radius} ry={spot.radius} fill="#000000" />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(15, 23, 42, 0.62)" mask="url(#tutorial-hole)" />
      </svg>
      {spot && (
        <div
          key={`ring-${index}`}
          className="tutorial-ring"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            borderRadius: spot.radius,
            ["--r" as string]: `${spot.radius}px`,
          }}
        />
      )}
      <div
        key={`card-${index}`}
        ref={cardRef}
        className="glass tutorial-card"
        style={{ ...placeCard(spot, cardH), visibility: ready ? "visible" : "hidden" }}
      >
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
