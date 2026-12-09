/** Contador de palabras y caracteres (sección 6.4). Funciona sin conexión. */

export interface TextCount {
  words: number;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  paragraphs: number;
  sentences: number;
}

export function countText(text: string): TextCount {
  const trimmed = text.trim();
  const words = trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  const paragraphs = trimmed === "" ? 0 : trimmed.split(/\n\s*\n/).filter((p) => p.trim() !== "").length;
  const sentences = trimmed === "" ? 0 : trimmed.split(/[.!?]+(\s|$)/).filter((s) => s && s.trim() !== "").length;
  return {
    words,
    charsWithSpaces: text.length,
    charsWithoutSpaces: text.replace(/\s/g, "").length,
    paragraphs,
    sentences,
  };
}
