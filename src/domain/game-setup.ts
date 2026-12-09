/** Arma la configuración de una sesión a partir de un juego guardado (sección 4). */

import type { GameSetup, Team } from "./types";
import { TEAM_PRESETS, buildTriviaQuestions, type ItemForTrivia } from "./trivia";

export function teamsFromPresets(ids: readonly string[]): Team[] {
  return TEAM_PRESETS.filter((t) => ids.includes(t.id)).map((t) => ({ id: t.id, name: t.name, color: t.color, points: 0 }));
}

export function triviaSetup(params: {
  name: string;
  items: ItemForTrivia[];
  teamIds: string[];
  timerSecs: number;
  random?: () => number;
}): { setup: GameSetup; skipped: string[] } {
  const { questions, skipped } = buildTriviaQuestions(params.items, params.random);
  return {
    setup: {
      name: params.name,
      kind: "trivia",
      questions,
      teams: teamsFromPresets(params.teamIds),
      timerSecs: params.timerSecs,
    },
    skipped,
  };
}

export function timerSetup(minutes: number): GameSetup {
  return { name: "Temporizador", kind: "temporizador", questions: [], teams: [], timerSecs: Math.max(1, Math.round(minutes * 60)) };
}
