import { useSessionView } from "../../lib/session";
import type { PageProps } from "../../shell/types";
import type { TeacherView } from "../../domain/types";
import { SessionSetup } from "./SessionSetup";
import { Notebook } from "./Notebook";

/** Modo clase: sin sesión muestra la configuración; con sesión, la vista de la docente. */
export default function ModoClasePage({ params, navigate }: PageProps) {
  const view = useSessionView();
  if (view && view.role === "teacher") {
    return <Notebook view={view as TeacherView} navigate={navigate} />;
  }
  return <SessionSetup initialGameId={params.get("game")} navigate={navigate} />;
}
