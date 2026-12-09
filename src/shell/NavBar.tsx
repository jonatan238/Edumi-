import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GraduationCap, Maximize, Play, Search, Sparkles, SlidersHorizontal, SunMoon } from "lucide-react";
import { NAV_MODULES } from "./modules";
import type { PageId } from "./routes";

interface Props {
  page: PageId;
  visible: PageId[];
  onNavigate: (to: string) => void;
  onSearch: () => void;
  onFullscreen: () => void;
}

/** Barra fija de píldora con vidrio líquido (sección 19.3). El módulo activo lleva una gota que se desplaza. */
export function NavBar({ page, visible, onNavigate, onSearch, onFullscreen }: Props) {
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
    <nav
      aria-label="Navegación principal"
      className="glass-nav fixed inset-x-3 top-3 z-40 mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-2 px-2"
    >
      <button
        type="button"
        onClick={() => onNavigate("inicio")}
        className="flex min-w-0 items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 hover:bg-white/60"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-hint text-azul">
          <GraduationCap size={16} strokeWidth={2} />
        </span>
        <span className="hidden font-display text-[12px] font-semibold xl:inline">Classroom OS</span>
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
        <IconButton label="Pantalla completa (F11)" onClick={onFullscreen}>
          <Maximize size={15} strokeWidth={2} />
        </IconButton>
        <IconButton label="Cambio de tema: capa 3" disabled>
          <SunMoon size={15} strokeWidth={2} />
        </IconButton>
        <IconButton label="Configuración" active={page === "configuracion"} onClick={() => onNavigate("configuracion")}>
          <SlidersHorizontal size={15} strokeWidth={2} />
        </IconButton>
      </div>
    </nav>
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
