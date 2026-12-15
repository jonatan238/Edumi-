import { createContext, useContext } from "react";
import { sceneOf, type SceneKind } from "./scenes";

/** Color propio de cada juego: pastel para la tarjeta y un tono más fuerte para íconos y texto. */
export interface GameTheme {
  solid: string;
  pastel: string;
  blob1: string;
  blob2: string;
  ink: string;
  scene: SceneKind;
}

type Palette = Omit<GameTheme, "scene">;

export const GAME_THEMES: Record<string, Palette> = {
  trivia: { solid: "#3B82F6", pastel: "#DBEAFE", blob1: "#93C5FD", blob2: "#BFDBFE", ink: "#1E3A8A" },
  verdadero_falso: { solid: "#10B981", pastel: "#D1FAE5", blob1: "#6EE7B7", blob2: "#A7F3D0", ink: "#065F46" },
  completar_espacios: { solid: "#D97706", pastel: "#FEF3C7", blob1: "#FDE68A", blob2: "#FEF3C7", ink: "#92400E" },
  ordenar_oraciones: { solid: "#84CC16", pastel: "#ECFCCB", blob1: "#BEF264", blob2: "#D9F99D", ink: "#3F6212" },
  detectar_errores: { solid: "#6366F1", pastel: "#E0E7FF", blob1: "#A5B4FC", blob2: "#C7D2FE", ink: "#3730A3" },
  jeopardy: { solid: "#06B6D4", pastel: "#CFFAFE", blob1: "#67E8F9", blob2: "#A5F3FC", ink: "#155E75" },
  memory: { solid: "#E11D48", pastel: "#FFE4E6", blob1: "#FDA4AF", blob2: "#FECDD3", ink: "#9F1239" },
  ahorcado: { solid: "#EA580C", pastel: "#FFEDD5", blob1: "#FDBA74", blob2: "#FED7AA", ink: "#9A3412" },
  taboo: { solid: "#0D9488", pastel: "#CCFBF1", blob1: "#5EEAD4", blob2: "#99F6E4", ink: "#115E59" },
  unir: { solid: "#8B5CF6", pastel: "#EDE9FE", blob1: "#C4B5FD", blob2: "#DDD6FE", ink: "#5B21B6" },
};

const FALLBACK: GameTheme = { ...GAME_THEMES.trivia, scene: "dia" };

export const themeOf = (kind: string): GameTheme => ({ ...(GAME_THEMES[kind] ?? GAME_THEMES.trivia), scene: sceneOf(kind) });

/** El juego en curso pone su tema para que las pantallas internas (tarjetas, marcos) tomen sus colores. */
export const GameThemeContext = createContext<GameTheme>(FALLBACK);
export const useGameTheme = () => useContext(GameThemeContext);
