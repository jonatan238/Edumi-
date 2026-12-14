import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Variant = "primary" | "secondary" | "soft" | "danger" | "ghost";

/** Botones con forma de píldora en tres variantes (sección 19.4). Tamaños compactos. */
const VARIANTS: Record<Variant, string> = {
  primary: "bg-slate-text text-white shadow-sm hover:bg-tinta",
  secondary: "bg-white/90 border border-mist text-tinta hover:border-silver",
  soft: "bg-sky-hint text-tinta hover:brightness-95",
  danger: "bg-white border border-rosa/40 text-rosa-texto hover:bg-rosa/5",
  ghost: "text-slate-text hover:bg-mist/70",
};

export function Button({
  variant = "secondary",
  icon,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-[transform,background-color,color,box-shadow,opacity] duration-300 hover:-translate-y-px active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0 ${VARIANTS[variant]} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}

export function Card({ children, className = "", hover = false, tutorial }: { children: ReactNode; className?: string; hover?: boolean; tutorial?: string }) {
  return <section data-tutorial={tutorial} className={`glass min-w-0 p-4 ${hover ? "glass-hover" : ""} ${className}`}>{children}</section>;
}

type Tone = "blue" | "mist" | "orange" | "green" | "violet" | "rose" | "tinta";
const TONES: Record<Tone, string> = {
  blue: "bg-sky-hint/70 text-tinta",
  mist: "bg-mist text-slate-text",
  orange: "bg-naranja/15 text-naranja-texto",
  green: "bg-verde/15 text-verde-texto",
  violet: "bg-violeta/15 text-violeta-texto",
  rose: "bg-rosa/12 text-rosa-texto",
  tinta: "bg-tinta text-white",
};

export function Chip({ tone = "mist", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Pestañas tipo píldora. La activa usa el celeste de "estado activo". */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; disabled?: boolean; title?: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          disabled={it.disabled}
          title={it.title}
          onClick={() => onChange(it.id)}
          className={`h-7 rounded-full px-3 text-xs font-medium transition-[background-color,color] duration-300 ${
            it.id === value ? "bg-sky-hint text-tinta shadow-sm" : "bg-white/80 text-slate-text hover:bg-white"
          } disabled:opacity-45`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-300 disabled:opacity-40 ${checked ? "bg-slate-text" : "bg-silver"}`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-300 ${checked ? "translate-x-4" : ""}`}
        style={{ transitionTimingFunction: "var(--ease-liquid)" }}
      />
    </button>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`block ${className}`}>
      <span className="section-label mb-1 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-text/80">{hint}</span>}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`field-input ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`field-input ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`field-input pr-7 ${props.className ?? ""}`} />;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-xl font-semibold text-tinta">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-slate-text">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
    </header>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-silver/80 bg-white/40 p-4 text-center text-xs text-slate-text">{children}</div>;
}

export function ErrorNotice({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return <div role="alert" className="rounded-xl border border-rosa/30 bg-rosa/10 px-3 py-2 text-xs text-rosa-texto">{message}</div>;
}

export function ComingSoon({ text = "Disponible en la capa 2" }: { text?: string }) {
  return <Chip tone="mist">{text}</Chip>;
}

/** Modal en un portal propio: así no queda recortado por las tarjetas con desenfoque. */
export function Modal({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex overflow-y-auto bg-tinta/25 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass m-auto w-full max-w-md animate-[pop_0.35s_var(--ease-liquid)] p-5"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="rounded-full p-1 text-slate-text hover:bg-mist">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Confirmación para acciones destructivas o irreversibles (RF-04). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-slate-text">{message}</p>
    </Modal>
  );
}

export function SaveBadge({ status, error }: { status: "idle" | "saving" | "saved" | "error"; error?: string | null }) {
  if (status === "error") return <Chip tone="rose">{error ?? "No se pudo guardar"}</Chip>;
  if (status === "saving") return <Chip tone="mist">Guardando…</Chip>;
  if (status === "saved") return <Chip tone="green">Guardado</Chip>;
  return null;
}

export function Stat({ value, label, extra }: { value: ReactNode; label: string; extra?: ReactNode }) {
  return (
    <div className="glass glass-hover p-3.5">
      <div className="font-display text-2xl font-semibold text-tinta">{value}</div>
      <div className="mt-1 text-xs text-slate-text">{label}</div>
      {extra && <div className="mt-0.5 text-xs text-slate-text/80">{extra}</div>}
    </div>
  );
}
