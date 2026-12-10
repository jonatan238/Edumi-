import { Compass } from "lucide-react";
import { Button, Card } from "../../ui";
import { useTutorial } from "./TutorialProvider";

/** Acceso al tutorial desde Inicio: sirve para empezarlo si se saltó y para repetirlo después. */
export function TutorialCard() {
  const { start, estado } = useTutorial();
  const done = estado === "completado";
  return (
    <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sky-hint text-azul">
          <Compass size={18} />
        </span>
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold">{done ? "Repetir el tutorial" : "Tutorial de Edumi"}</div>
          <p className="text-[12px] text-slate-text">Explica para qué sirve cada pantalla y cada botón. Podés saltearlo cuando quieras.</p>
        </div>
      </div>
      <Button variant="primary" icon={<Compass size={13} />} onClick={start}>
        {done ? "Repetir" : "Empezar"}
      </Button>
    </Card>
  );
}
