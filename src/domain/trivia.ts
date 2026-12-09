/** Arma las preguntas de una trivia a partir de ítems tipo "pregunta" (sección 4.1). */

import type { Question, Choice } from "./types";
import { splitLines } from "./items";

export interface ItemForTrivia {
  id: string;
  item_type: string;
  data: unknown;
}

export const TEAM_PRESETS = [
  { id: "rojo", name: "Equipo Rojo", color: "#F43F5E" },
  { id: "azul", name: "Equipo Azul", color: "#3B82F6" },
  { id: "verde", name: "Equipo Verde", color: "#10B981" },
  { id: "violeta", name: "Equipo Violeta", color: "#8B5CF6" },
] as const;

export const OPTION_KEYS = ["A", "B", "C", "D"] as const;

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Convierte ítems en preguntas de trivia.
 * Un ítem sin al menos una opción incorrecta no puede jugarse como opción múltiple y se omite.
 */
export function buildTriviaQuestions(
  items: ItemForTrivia[],
  random: () => number = Math.random,
): { questions: Question[]; skipped: string[] } {
  const questions: Question[] = [];
  const skipped: string[] = [];
  for (const item of items) {
    if (item.item_type !== "pregunta") continue;
    const data = (typeof item.data === "string" ? safeParse(item.data) : item.data) as Record<string, unknown>;
    const prompt = String(data.enunciado ?? "").trim();
    const correct = String(data.respuesta_correcta ?? "").trim();
    const wrong = splitLines(data.opciones_incorrectas).slice(0, 3);
    if (!prompt || !correct || wrong.length === 0) {
      skipped.push(prompt || item.id);
      continue;
    }
    const texts = shuffle([correct, ...wrong], random);
    const options: Choice[] = texts.map((text, i) => ({ key: OPTION_KEYS[i], text }));
    const correctKey = options.find((o) => o.text === correct)!.key;
    questions.push({
      id: item.id,
      prompt,
      options,
      correctKey,
      explanation: String(data.explicacion ?? ""),
    });
  }
  return { questions, skipped };
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
