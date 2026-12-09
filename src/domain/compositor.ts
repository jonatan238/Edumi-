/** Compositor de actividades imprimibles (sección 5.4): arma la hoja a partir de ítems existentes, sin inventar contenido. */

import { parseBlanks } from "./items";

export type ActivityKind = "completar" | "verdadero_falso" | "preguntas";

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  completar: "Completar espacios",
  verdadero_falso: "Verdadero o falso",
  preguntas: "Preguntas de comprensión",
};

export interface SheetItem {
  item_type: string;
  data: Record<string, unknown>;
}

export interface Sheet {
  title: string;
  instructions: string;
  exercises: string[];
}

const TEXT_OF: Record<string, string> = { oracion: "texto", afirmacion: "texto", pregunta: "enunciado" };

/** Toma hasta `count` ítems del tipo que corresponde a la actividad y arma las consignas. */
export function buildSheet(params: { title: string; kind: ActivityKind; items: SheetItem[]; count: number }): Sheet {
  const wanted = params.kind === "completar" ? "oracion" : params.kind === "verdadero_falso" ? "afirmacion" : "pregunta";
  const pool = params.items.filter((i) => i.item_type === wanted);
  const picked = pool.slice(0, Math.max(0, params.count));
  const exercises = picked.map((item, index) => {
    const text = String(item.data[TEXT_OF[wanted]] ?? item.data.enunciado ?? "").trim();
    if (params.kind === "completar") {
      const { parts, answers } = parseBlanks(text);
      const body = parts.reduce((acc, part, i) => acc + part + (i < answers.length ? "_______" : ""), "");
      return `${index + 1}. ${body}`;
    }
    if (params.kind === "verdadero_falso") return `${index + 1}. ${text}   V ☐   F ☐`;
    return `${index + 1}. ${text}\n   ____________________________________________`;
  });
  const instructions =
    params.kind === "completar"
      ? "Completá los espacios con la forma correcta del verbo."
      : params.kind === "verdadero_falso"
        ? "Marcá si cada afirmación es verdadera (V) o falsa (F)."
        : "Respondé cada pregunta con tus palabras.";
  return { title: params.title, instructions, exercises };
}
