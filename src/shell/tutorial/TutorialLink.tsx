import { Compass } from "lucide-react";
import { useTutorial } from "./TutorialProvider";

/** Enlace discreto al pie de Inicio: empieza el tutorial si se saltó y lo repite después. */
export function TutorialLink() {
  const { start, estado } = useTutorial();
  return (
    <div className="mt-8 flex items-center justify-center">
      <button
        type="button"
        onClick={start}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-slate-text transition hover:bg-white/70 hover:text-tinta"
      >
        <Compass size={12} />
        {estado === "completado" ? "Repetir el tutorial" : "Ver el tutorial"}
      </button>
    </div>
  );
}
