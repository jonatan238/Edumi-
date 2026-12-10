/**
 * Preguntas de los juegos de opción múltiple (sección 4.1). Cada tipo toma su contenido del modelo compartido (sección 9).
 * Los juegos de opción múltiple se juegan en Modo clase. Memory, ahorcado, ordenar, taboo y jeopardy tienen su pantalla en Juegos.
 */

import type { Choice, GameSetup, Question } from "./types";
import { parseBlanks } from "./items";
import { OPTION_KEYS, buildTriviaQuestions, shuffle, type ItemForTrivia } from "./trivia";
import { teamsFromPresets } from "./game-setup";

export type PlayableKind = "trivia" | "verdadero_falso" | "completar_espacios" | "detectar_errores";

export const PLAYABLE_KINDS: PlayableKind[] = ["trivia", "verdadero_falso", "completar_espacios", "detectar_errores"];

export function isPlayableKind(kind: string): kind is PlayableKind {
  return (PLAYABLE_KINDS as string[]).includes(kind);
}

function dataOf(item: ItemForTrivia): Record<string, unknown> {
  if (typeof item.data !== "string") return (item.data ?? {}) as Record<string, unknown>;
  try {
    return JSON.parse(item.data) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function options(texts: string[], correct: string, random: () => number): { options: Choice[]; correctKey: string } {
  const ordered = shuffle(texts, random);
  const list: Choice[] = ordered.map((text, i) => ({ key: OPTION_KEYS[i], text }));
  return { options: list, correctKey: list.find((o) => o.text === correct)!.key };
}

/** Verdadero o falso: cada afirmación se convierte en una pregunta de dos opciones. */
export function verdaderoFalsoQuestions(items: ItemForTrivia[], random: () => number = Math.random) {
  const questions: Question[] = [];
  const skipped: string[] = [];
  for (const item of items.filter((i) => i.item_type === "afirmacion")) {
    const data = dataOf(item);
    const text = String(data.texto ?? "").trim();
    const value = String(data.valor ?? "").toLowerCase();
    if (!text || (value !== "verdadero" && value !== "falso")) {
      skipped.push(text || item.id);
      continue;
    }
    const truth = value === "verdadero" ? "Verdadero" : "Falso";
    const built = options(["Verdadero", "Falso"], truth, random);
    questions.push({ id: item.id, prompt: text, options: built.options, correctKey: built.correctKey, explanation: String(data.explicacion ?? "") });
  }
  return { questions, skipped };
}

/** Completar espacios: se pregunta el primer hueco; las alternativas salen de otros huecos del contenido. */
export function completarEspaciosQuestions(items: ItemForTrivia[], random: () => number = Math.random) {
  const sentences = items
    .filter((i) => i.item_type === "oracion")
    .map((i) => ({ item: i, parsed: parseBlanks(String(dataOf(i).texto ?? "")) }))
    .filter((s) => s.parsed.answers.length > 0);
  const allAnswers = sentences.flatMap((s) => s.parsed.answers);
  const questions: Question[] = [];
  const skipped: string[] = [];
  for (const { item, parsed } of sentences) {
    const [answer] = parsed.answers.map((a) => a.split("/")[0].trim());
    const distractors = [...new Set(allAnswers.map((a) => a.split("/")[0].trim()))].filter((a) => a !== answer);
    if (!answer || distractors.length === 0) {
      skipped.push(item.id);
      continue;
    }
    const picks = shuffle(distractors, random).slice(0, 3);
    const built = options([answer, ...picks], answer, random);
    const prompt = `${parsed.parts[0]}_____${parsed.parts[1] ?? ""}${parsed.parts.slice(2).join("")}`.trim();
    questions.push({ id: item.id, prompt, options: built.options, correctKey: built.correctKey, explanation: "" });
  }
  return { questions, skipped };
}

/** Detectar errores: se muestran la oración correcta y su versión con error; hay que elegir la correcta. */
export function detectarErroresQuestions(items: ItemForTrivia[], random: () => number = Math.random) {
  const questions: Question[] = [];
  const skipped: string[] = [];
  for (const item of items.filter((i) => i.item_type === "oracion")) {
    const data = dataOf(item);
    const correct = String(data.texto ?? "").trim();
    const wrong = String(data.version_error ?? "").trim();
    if (!correct || !wrong) {
      skipped.push(correct || item.id);
      continue;
    }
    const built = options([correct, wrong], correct, random);
    questions.push({
      id: item.id,
      prompt: "¿Cuál de estas oraciones está correcta?",
      options: built.options,
      correctKey: built.correctKey,
      explanation: String(data.correccion ?? data.explicacion ?? ""),
    });
  }
  return { questions, skipped };
}

/** Arma la sesión de un juego según su tipo. Devuelve los ítems que no sirven para ese juego y por qué quedaron afuera. */
export function gameSetup(params: {
  kind: PlayableKind;
  name: string;
  items: ItemForTrivia[];
  teamIds: string[];
  timerSecs: number;
  random?: () => number;
}): { setup: GameSetup; skipped: string[] } {
  const random = params.random ?? Math.random;
  const built =
    params.kind === "trivia"
      ? buildTriviaQuestions(params.items, random)
      : params.kind === "verdadero_falso"
        ? verdaderoFalsoQuestions(params.items, random)
        : params.kind === "completar_espacios"
          ? completarEspaciosQuestions(params.items, random)
          : detectarErroresQuestions(params.items, random);
  return {
    setup: { name: params.name, kind: params.kind, questions: built.questions, teams: teamsFromPresets(params.teamIds), timerSecs: params.timerSecs },
    skipped: built.skipped,
  };
}

