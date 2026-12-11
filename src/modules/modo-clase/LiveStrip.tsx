import type { ReactNode } from "react";
import { Card } from "../../ui";

/** Franja superior de Modo clase: muestra qué está activo ahora mismo y a un costado, la acción que corresponde. */
export function LiveStrip({ active, title, detail, aside }: { active: boolean; title: string; detail?: string; aside?: ReactNode }) {
  return (
    <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? "bg-naranja" : "bg-silver"}`} aria-hidden />
        <div className="min-w-0">
          <div className="section-label">{active ? "En vivo" : "Sin actividad en curso"}</div>
          <div className="truncate font-display text-base font-semibold text-tinta">{title}</div>
          {detail && <div className="text-sm text-slate-text">{detail}</div>}
        </div>
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </Card>
  );
}
