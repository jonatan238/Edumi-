import type { LucideIcon } from "lucide-react";
import { CalendarDays, Dices, FileText, FolderOpen, Gamepad2, GraduationCap, House, Languages, Users } from "lucide-react";
import type { PageId } from "./routes";

export interface ModuleDef {
  id: PageId;
  label: string;
  icon: LucideIcon;
}

/** Los nueve módulos del centro de la barra (sección 19.3). */
export const NAV_MODULES: ModuleDef[] = [
  { id: "inicio", label: "Inicio", icon: House },
  { id: "cursos", label: "Cursos", icon: Users },
  { id: "ruleta", label: "Ruleta", icon: Dices },
  { id: "juegos", label: "Juegos", icon: Gamepad2 },
  { id: "planificador", label: "Planificador", icon: CalendarDays },
  { id: "material", label: "Material", icon: FileText },
  { id: "traductorado", label: "Traductorado", icon: Languages },
  { id: "biblioteca", label: "Biblioteca", icon: FolderOpen },
  { id: "academica", label: "Académica", icon: GraduationCap },
];

export const PAGE_TITLES: Record<PageId, string> = {
  inicio: "Inicio",
  cursos: "Cursos",
  ruleta: "Ruleta",
  juegos: "Juegos",
  planificador: "Planificador",
  material: "Material didáctico",
  traductorado: "Traductorado",
  biblioteca: "Biblioteca",
  academica: "Organización académica",
  "modo-clase": "Modo clase",
  asistente: "Asistente IA",
  configuracion: "Configuración",
};
