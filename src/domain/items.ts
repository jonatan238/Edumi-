/** Tipos de ítem del contenido compartido (sección 9). */

export const ITEM_TYPES = ["pregunta", "afirmacion", "oracion", "par", "palabra"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  pregunta: "Pregunta",
  afirmacion: "Afirmación",
  oracion: "Oración",
  par: "Par",
  palabra: "Palabra",
};

/** Campos del objeto `data` por tipo, con su etiqueta visible. */
export const ITEM_FIELDS: Record<ItemType, { key: string; label: string; required?: boolean; multiline?: boolean; hint?: string }[]> = {
  pregunta: [
    { key: "enunciado", label: "Enunciado", required: true, multiline: true },
    { key: "respuesta_correcta", label: "Respuesta correcta", required: true },
    { key: "opciones_incorrectas", label: "Opciones incorrectas", multiline: true, hint: "Una por línea. La trivia usa hasta 3." },
    { key: "categoria", label: "Categoría", hint: "Para Jeopardy: nombre de la columna. Ej.: Past tense" },
    { key: "explicacion", label: "Explicación", multiline: true },
  ],
  afirmacion: [
    { key: "texto", label: "Afirmación", required: true, multiline: true },
    { key: "valor", label: "Es", hint: "verdadero o falso. Para Verdadero o falso." },
    { key: "explicacion", label: "Explicación", multiline: true },
  ],
  oracion: [
    { key: "texto", label: "Oración", required: true, multiline: true, hint: "Para huecos, poné la respuesta entre corchetes: She [has been] living here." },
    { key: "version_error", label: "Versión con error", hint: "Opcional. Para Detectar errores: la misma oración con un error." },
    { key: "explicacion", label: "Explicación", multiline: true },
  ],
  par: [
    { key: "elemento_a", label: "Elemento A", required: true },
    { key: "elemento_b", label: "Elemento B", required: true },
    { key: "tipo_relacion", label: "Tipo de relación", required: true, hint: "definicion, traduccion, imagen o respuesta" },
  ],
  palabra: [
    { key: "texto", label: "Palabra", required: true },
    { key: "pista", label: "Pista" },
    { key: "definicion", label: "Definición", multiline: true },
    { key: "traduccion", label: "Traducción" },
    { key: "terminos_prohibidos", label: "Términos prohibidos", hint: "Separados por coma. Para Taboo." },
  ],
};

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const DIFFICULTIES = ["fácil", "media", "difícil"] as const;

/** Valida un ítem antes de guardarlo: devuelve los mensajes de error (vacío si está bien). */
export function validateItemData(type: ItemType, data: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const field of ITEM_FIELDS[type]) {
    if (field.required) {
      const value = data[field.key];
      if (typeof value !== "string" || value.trim() === "") {
        errors.push(`Falta completar «${field.label}».`);
      }
    }
  }
  return errors;
}

/** Opciones incorrectas guardadas como texto (una por línea) -> lista limpia. */
export function splitLines(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof value !== "string") return [];
  return value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Lista separada por comas -> lista limpia. */
export function splitComma(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Partes de una oración con huecos: "She [has been] living" -> texto y respuestas. */
export function parseBlanks(text: string): { parts: string[]; answers: string[] } {
  const parts: string[] = [];
  const answers: string[] = [];
  const regex = /\[([^\]]+)\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    parts.push(text.slice(last, match.index));
    answers.push(match[1]);
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return { parts, answers };
}
