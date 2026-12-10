import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GraduationCap, Minimize2, Maximize2, Minus, Play, RefreshCw, Search, Sparkles, SlidersHorizontal, SunMoon, X } from "lucide-react";
import { closeWindow, isFullscreen, minimizeWindow, toggleFullscreen } from "../lib/window";
import { isTauri } from "../lib/backend";
import { checkForUpdate, installPendingUpdate } from "../lib/updates";
import { NAV_MODULES } from "./modules";
import type { PageId } from "./routes";

interface Props {
  page: PageId;
  visible: PageId[];
  onNavigate: (to: string) => void;
  onSearch: () => void;
}

/** Barra fija de píldora con vidrio líquido (sección 19.3). El módulo activo lleva una gota que se desplaza. */
export function NavBar({ page, visible, onNavigate, onSearch }: Props) {
  const modules = NAV_MODULES.filter((m) => visible.includes(m.id));
  const refs = useRef(new Map<PageId, HTMLButtonElement>());
  const group = useRef<HTMLDivElement>(null);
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
    if (group.current) ro.observe(group.current);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [page, modules.length]);

  return (
    <>
    <nav
      aria-label="Navegación principal"
      data-tauri-drag-region
      className="glass-nav fixed left-3 right-[11.5rem] top-3 z-40 flex h-12 items-center justify-between gap-2 px-2"
    >
      <button
        type="button"
        onClick={() => onNavigate("inicio")}
        className="flex min-w-0 items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 hover:bg-white/60"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-hint text-azul">
          <GraduationCap size={16} strokeWidth={2} />
        </span>
        <span className="hidden font-display text-[12px] font-semibold xl:inline">Edumi</span>
      </button>

      <div ref={group} className="relative flex min-w-0 items-center gap-0.5 overflow-visible">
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
      </div>

      <div className="flex shrink-0 items-center gap-1 pr-0.5">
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
      </div>
    </nav>
    <WindowBubble />
    </>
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
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`group relative flex h-8 shrink-0 items-center gap-1.5 rounded-full transition-colors duration-300 ${
        active ? "px-3 text-[12px] font-semibold text-tinta" : "w-8 justify-center text-slate-text hover:bg-white/70"
      }`}
    >
      <span className="relative z-10 flex items-center gap-1.5">
        {children}
        {active && <span>{label}</span>}
      </span>
      {!active && (
        <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-tinta px-2 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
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
  tone = "text-slate-text hover:bg-white/70",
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
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative grid h-8 w-8 place-items-center rounded-full transition-all duration-300 hover:-translate-y-px active:scale-95 disabled:opacity-35 ${tone} ${
        active ? "ring-2 ring-tinta/15 ring-offset-1 ring-offset-white" : ""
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
    <div className="glass-nav fixed right-3 top-3 z-40 flex h-12 items-center gap-0.5 px-2" title={error ?? undefined}>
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
    </div>
  );
}
