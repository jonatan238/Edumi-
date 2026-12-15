/**
 * Qué tipo de ítem necesita cada juego y qué campos pide el formulario de "Preguntas".
 * Así la docente carga exactamente lo que el juego usa, sin tener que entender el modelo compartido.
 */

import type { ItemType } from "./items";

export interface QuestionSpec {
  itemType: ItemType;
  /** Campos del formulario, en orden. */
  keys: string[];
  /** Valores por defecto que se guardan sin pedirlos. */
  defaults?: Record<string, string>;
  /** Frase corta que explica qué cargar. */
  help: string;
  /** Campo que se usa como título en la lista. */
  title: string[];
}

export const QUESTION_SPECS: Record<string, QuestionSpec> = {
  trivia: {
    itemType: "pregunta",
    keys: ["enunciado", "respuesta_correcta", "opciones_incorrectas", "explicacion"],
    help: "Una pregunta con su respuesta correcta y hasta 3 respuestas incorrectas.",
    title: ["enunciado"],
  },
  verdadero_falso: {
    itemType: "afirmacion",
    keys: ["texto", "valor", "explicacion"],
    help: "Una afirmación en inglés y si es verdadera o falsa.",
    title: ["texto"],
  },
  completar_espacios: {
    itemType: "oracion",
    keys: ["texto", "explicacion"],
    help: "Escribí la oración y encerrá la respuesta entre corchetes. Ej.: She [has lived] in Paris.",
    title: ["texto"],
  },
  detectar_errores: {
    itemType: "oracion",
    keys: ["texto", "version_error", "explicacion"],
    help: "La oración correcta y la misma oración con un error.",
    title: ["texto"],
  },
  ordenar_oraciones: {
    itemType: "oracion",
    keys: ["texto"],
    help: "Una oración completa. El juego la mezcla y el alumno la ordena.",
    title: ["texto"],
  },
  memory: {
    itemType: "par",
    keys: ["elemento_a", "elemento_b"],
    defaults: { tipo_relacion: "traduccion" },
    help: "Dos elementos que van juntos. Ej.: go – ir.",
    title: ["elemento_a", "elemento_b"],
  },
  unir: {
    itemType: "par",
    keys: ["elemento_a", "elemento_b"],
    defaults: { tipo_relacion: "traduccion" },
    help: "Dos elementos que van juntos. El juego los muestra desordenados y el alumno los une con una línea. Ej.: book – libro.",
    title: ["elemento_a", "elemento_b"],
  },
  ahorcado: {
    itemType: "palabra",
    keys: ["texto", "pista", "traduccion"],
    help: "Una palabra sin espacios y una pista para ayudar.",
    title: ["texto"],
  },
  taboo: {
    itemType: "palabra",
    keys: ["texto", "terminos_prohibidos"],
    help: "La palabra a adivinar y los términos que no se pueden decir, separados por coma.",
    title: ["texto"],
  },
  jeopardy: {
    itemType: "pregunta",
    keys: ["categoria", "enunciado", "respuesta_correcta", "explicacion"],
    help: "Cada pregunta va en una columna (categoría). Los puntos suben según el orden de carga.",
    title: ["enunciado"],
  },
};

/** Texto principal de un ítem para listarlo, según el juego. */
export function titleOf(data: Record<string, unknown>, keys: string[]): string {
  const parts = keys.map((k) => String(data[k] ?? "").trim()).filter(Boolean);
  return parts.join(" – ") || "(sin texto)";
}
