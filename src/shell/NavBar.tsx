import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import edumiLogo from "../assets/edumi-logo.png";
import { Clock, Minimize2, Maximize2, Minus, Play, RefreshCw, Search, Sparkles, SlidersHorizontal, SunMoon, X } from "lucide-react";
import { closeWindow, isFullscreen, minimizeWindow, toggleFullscreen } from "../lib/window";
import { isTauri } from "../lib/backend";
import { fechaCorta, horaCorta } from "../lib/format";
import { checkForUpdate, installPendingUpdate } from "../lib/updates";
import { NAV_MODULES } from "./modules";
import type { PageId } from "./routes";

interface Props {
  page: PageId;
  visible: PageId[];
  onNavigate: (to: string) => void;
  onSearch: () => void;
}

interface HoverState {
  key: string;
  left: number;
  width: number;
  on: boolean;
}

interface HoverApi {
  enter: (key: string, el: HTMLElement) => void;
  leave: () => void;
}

const HoverContext = createContext<HoverApi | null>(null);

/** Quien está dentro de una burbuja recibe el efecto de gota al pasar el mouse por encima. */
function useHoverHandlers(key: string) {
  const api = useContext(HoverContext);
  return { onMouseEnter: (e: ReactMouseEvent<HTMLElement>) => api?.enter(key, e.currentTarget) };
}

/**
 * Burbuja de vidrio de la barra. Cada ícono que contiene recibe una gota que se estira apenas hacia abajo
 * al pasar el mouse y se desplaza hasta el siguiente ícono.
 */
function NavBubble({
  as = "div",
  label,
  title,
  className = "",
  drag = false,
  tutorial,
  children,
}: {
  as?: "div" | "nav";
  tutorial?: string;
  label?: string;
  title?: string;
  className?: string;
  drag?: boolean;
  children: ReactNode;
}) {
  const [hover, setHover] = useState<HoverState | null>(null);
  const api = useMemo<HoverApi>(
    () => ({
      enter: (key, el) => setHover({ key, left: el.offsetLeft, width: el.offsetWidth, on: true }),
      leave: () => setHover((h) => (h ? { ...h, on: false } : h)),
    }),
    [],
  );
  const Tag = as;
  return (
    <HoverContext.Provider value={api}>
      <Tag
        aria-label={label}
        title={title}
        data-tutorial={tutorial}
        data-tauri-drag-region={drag ? true : undefined}
        onPointerLeave={api.leave}
        onClickCapture={api.leave /* al hacer clic el ítem puede cambiar de tamaño: se quita la gota */}
        className={`glass-nav pointer-events-auto relative flex h-12 items-center gap-0.5 px-2 ${className}`}
      >
        {children}
        {hover && (
          <span className="nav-hover" aria-hidden style={{ left: hover.left, width: hover.width, opacity: hover.on ? 1 : 0 }}>
            <span key={hover.key} className="nav-hover-drop" />
          </span>
        )}
      </Tag>
    </HoverContext.Provider>
  );
}

/**
 * Barra superior en cuatro burbujas: Edumi a la izquierda, módulos al centro,
 * herramientas y ventana a la derecha. El módulo activo lleva una gota que se desplaza.
 */
export function NavBar({ page, visible, onNavigate, onSearch }: Props) {
  const modules = NAV_MODULES.filter((m) => visible.includes(m.id));
  const refs = useRef(new Map<PageId, HTMLButtonElement>());
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Mide el botón activo y reubica la gota cada vez que cambia el módulo o el tamaño.
  useLayoutEffect(() => {
    const place = () => {
      const el = refs.current.get(page);
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
      else setPill(null);
    };
    place();
    const ro = new ResizeObserver(place);
    const active = refs.current.get(page);
    if (active) ro.observe(active);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [page, modules.length]);

  return (
    <header className="pointer-events-none fixed inset-x-3 top-3 z-40 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
      <div className="flex items-center gap-2">
        <BrandButton onClick={() => onNavigate("inicio")} />
        <ClockBubble />
      </div>

      <NavBubble as="nav" label="Navegación principal" drag tutorial="nav-barra" className="min-w-0 justify-self-center max-md:col-span-3 max-md:row-start-2">
        {pill && <span className="nav-indicator" style={{ left: pill.left, width: pill.width }} aria-hidden />}
        {modules.map((m) => {
          const active = m.id === page;
          const Icon = m.icon;
          return (
            <NavItem
              key={m.id}
              label={m.label}
              active={active}
              buttonRef={(el) => {
                if (el) refs.current.set(m.id, el);
                else refs.current.delete(m.id);
              }}
              onClick={() => onNavigate(m.id)}
            >
              <Icon size={16} strokeWidth={2} />
            </NavItem>
          );
        })}
      </NavBubble>

      <div className="flex items-start gap-2 justify-self-end">
        <NavBubble>
          <IconButton label="Buscar (Ctrl+K)" onClick={onSearch}>
            <Search size={16} strokeWidth={2} />
          </IconButton>
          <IconButton label="Modo clase" tone="bg-naranja text-white shadow-sm" active={page === "modo-clase"} onClick={() => onNavigate("modo-clase")}>
            <Play size={14} fill="currentColor" strokeWidth={2} />
          </IconButton>
          <IconButton label="Asistente IA" tone="bg-violeta text-white shadow-sm" active={page === "asistente"} onClick={() => onNavigate("asistente")}>
            <Sparkles size={15} strokeWidth={2} />
          </IconButton>
          <IconButton label="Cambio de tema: capa 3" disabled>
            <SunMoon size={15} strokeWidth={2} />
          </IconButton>
          <IconButton label="Configuración" active={page === "configuracion"} onClick={() => onNavigate("configuracion")}>
            <SlidersHorizontal size={15} strokeWidth={2} />
          </IconButton>
          <QuickUpdate />
        </NavBubble>
        <WindowBubble />
      </div>
    </header>
  );
}

/** Fecha y hora junto al logo. Se actualiza cada 30 segundos y se oculta en pantallas angostas. */
function ClockBubble() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div
      className="glass-nav pointer-events-auto hidden h-11 items-center gap-2.5 rounded-full py-1 pl-1.5 pr-4 md:flex"
      title={`${fechaCorta(now)}, ${horaCorta(now)}`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-hint/60 text-azul-texto" aria-hidden>
        <Clock size={15} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-none tabular-nums">
        <span className="font-display text-[15px] font-semibold text-tinta">{horaCorta(now)}</span>
        <span className="mt-1 text-[11px] text-slate-text">{fechaCorta(now)}</span>
      </span>
    </div>
  );
}

/** Logo de Edumi sobre el fondo de la app: sin burbuja ni animación. */
function BrandButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Ir al inicio" onClick={onClick} className="pointer-events-auto flex items-center self-center">
      <img src={edumiLogo} alt="Edumi" className="h-11 w-auto" />
    </button>
  );
}

function NavItem({
  label,
  active,
  onClick,
  buttonRef,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
  children: ReactNode;
}) {
  const hover = useHoverHandlers(label);
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      {...hover}
      className={`group relative flex h-8 shrink-0 items-center gap-1.5 rounded-full transition-colors duration-300 ${
        active ? "px-3 text-xs font-semibold text-tinta" : "w-8 justify-center text-slate-text"
      }`}
    >
      {/* Al quedar seleccionado, el ícono y su texto hacen un pequeño rebote. */}
      <span className={`relative z-10 flex items-center gap-1.5 ${active ? "nav-select" : ""}`}>
        {children}
        {active && <span className="hidden md:inline">{label}</span>}
      </span>
      {!active && (
        <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-tinta px-2 py-0.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
          {label}
        </span>
      )}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  children,
  tone = "text-slate-text",
  active = false,
  disabled = false,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  tone?: string;
  active?: boolean;
  disabled?: boolean;
}) {
  const hover = useHoverHandlers(label);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      {...hover}
      className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-300 hover:-translate-y-px active:scale-95 disabled:opacity-35 ${tone} ${
        active ? "nav-select ring-2 ring-tinta/15 ring-offset-1 ring-offset-white" : ""
      }`}
    >
      {children}
    </button>
  );
}

type UpdateState = "idle" | "checking" | "available" | "installing" | "latest" | "error";

/**
 * Actualización rápida desde la barra: busca una versión nueva y, si la hay, la instala con un clic.
 * Solo aparece en la app de escritorio.
 */
function QuickUpdate() {
  const [state, setState] = useState<UpdateState>("idle");
  const [version, setVersion] = useState<string | null>(null);
  if (!isTauri()) return null;

  const run = async () => {
    if (state === "checking" || state === "installing") return;
    if (state === "available") {
      setState("installing");
      try {
        await installPendingUpdate();
      } catch {
        setState("error");
      }
      return;
    }
    setState("checking");
    try {
      const status = await checkForUpdate();
      setVersion(status.version ?? null);
      setState(status.available ? "available" : "latest");
    } catch {
      setState("error");
    }
  };

  const labels: Record<UpdateState, string> = {
    idle: "Buscar actualizaciones",
    checking: "Buscando actualizaciones…",
    available: `Instalar la versión ${version ?? "nueva"}`,
    installing: "Instalando la actualización…",
    latest: "Estás al día · buscar de nuevo",
    error: "No se pudo buscar · reintentar",
  };
  const busy = state === "checking" || state === "installing";

  return (
    <IconButton
      label={labels[state]}
      tone={state === "available" ? "bg-verde text-white shadow-sm" : undefined}
      onClick={() => void run()}
    >
      <RefreshCw size={15} strokeWidth={2} className={busy ? "animate-spin" : undefined} />
    </IconButton>
  );
}

/** Burbuja aparte arriba a la derecha: minimizar, pantalla completa y cerrar. Solo aparece en la app de escritorio. */
function WindowBubble() {
  const [full, setFull] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    isFullscreen().then(setFull).catch(() => undefined);
  }, []);
  if (!isTauri()) return null;
  const run = (action: () => Promise<unknown>) => {
    setError(null);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };
  return (
    <NavBubble className="shrink-0" title={error ?? undefined}>
      <IconButton label="Minimizar" onClick={() => run(minimizeWindow)}>
        <Minus size={15} strokeWidth={2} />
      </IconButton>
      <IconButton
        label={full ? "Salir de pantalla completa" : "Pantalla completa"}
        onClick={() => run(() => toggleFullscreen().then(setFull))}
      >
        {full ? <Minimize2 size={14} strokeWidth={2} /> : <Maximize2 size={14} strokeWidth={2} />}
      </IconButton>
      <IconButton label="Cerrar" tone="text-slate-text hover:bg-rosa hover:text-white" onClick={() => run(closeWindow)}>
        <X size={15} strokeWidth={2} />
      </IconButton>
    </NavBubble>
  );
}
