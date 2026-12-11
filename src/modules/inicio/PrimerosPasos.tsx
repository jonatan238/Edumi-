import { CheckCircle2, Circle, X } from "lucide-react";
import { useSettings } from "../../lib/settings";
import { useTable } from "../../lib/hooks";
import { bool } from "../../lib/format";
import { Button, Card } from "../../ui";

/** Guía para la primera vez: cada paso se marca solo, según lo que ya cargaste. Se puede ocultar. */
export function PrimerosPasos({ navigate }: { navigate: (to: string) => void }) {
  const courses = useTable("courses");
  const students = useTable("students");
  const games = useTable("games");
  const plans = useTable("lesson_plans");
  const settings = useSettings();

  const steps = [
    {
      done: courses.rows.some((c) => !bool(c.archived)),
      title: "Creá tu primer curso",
      text: "Un curso agrupa a tus alumnos y sus clases.",
      page: "cursos",
    },
    {
      done: students.rows.length > 0,
      title: "Cargá los alumnos",
      text: "Escribilos uno por uno o importá una lista CSV desde Cursos.",
      page: "cursos",
    },
    {
      done: games.rows.length > 0,
      title: "Armá un juego con preguntas",
      text: "En Juegos elegís el tipo, agregás preguntas y después lo jugás en Modo clase.",
      page: "juegos",
    },
    {
      done: plans.rows.length > 0,
      title: "Planificá una clase",
      text: "En Planificador guardás objetivos, contenidos y actividades con sus tiempos.",
      page: "planificador",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (settings.values.primerosPasosOcultos === "1" || doneCount === steps.length) return null;

  return (
    <Card className="mb-6 space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="section-label">Primeros pasos · {doneCount} de {steps.length}</div>
          <p className="mt-1 text-sm text-slate-text">
            Estos pasos se marcan solos a medida que cargás cosas. Si querés probar sin cargar nada, usá «Cargar datos de ejemplo» en Configuración.
          </p>
        </div>
        <button
          type="button"
          aria-label="Ocultar primeros pasos"
          title="Ocultar"
          onClick={() => void settings.set("primerosPasosOcultos", "1")}
          className="rounded-full p-1 text-slate-text hover:bg-mist"
        >
          <X size={16} />
        </button>
      </div>
      <ol className="grid gap-2 md:grid-cols-2">
        {steps.map((step) => (
          <li key={step.title} className="flex items-start gap-3 rounded-2xl bg-white/70 p-3">
            {step.done ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-verde-texto" /> : <Circle size={18} className="mt-0.5 shrink-0 text-slate-text/70" />}
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-semibold ${step.done ? "text-slate-text line-through" : "text-tinta"}`}>{step.title}</div>
              <div className="text-xs text-slate-text">{step.text}</div>
            </div>
            {!step.done && (
              <Button variant="soft" className="h-7 shrink-0" onClick={() => navigate(step.page)}>
                Ir
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
