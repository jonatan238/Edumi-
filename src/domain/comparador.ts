/** Comparador de dos traducciones del mismo texto: diferencias palabra por palabra (LCS). */

export type Mark = "same" | "only";

export interface Piece {
  text: string;
  mark: Mark;
}

const MAX_WORDS = 1500;

/** Parte un texto en palabras, sin espacios ni saltos de línea. */
export function words(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Compara dos textos. Devuelve, para cada lado, los tramos iguales y los que aparecen solo en ese lado.
 * Con textos muy largos devuelve null (el cálculo crece con el cuadrado de las palabras).
 */
export function compareWords(a: string, b: string): { left: Piece[]; right: Piece[] } | null {
  const x = words(a);
  const y = words(b);
  if (x.length > MAX_WORDS || y.length > MAX_WORDS) return null;

  const n = x.length;
  const m = y.length;
  const width = m + 1;
  const table = new Uint16Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = x[i] === y[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }

  const left: Piece[] = [];
  const right: Piece[] = [];
  const push = (list: Piece[], text: string, mark: Mark) => {
    const last = list[list.length - 1];
    if (last && last.mark === mark) last.text += ` ${text}`;
    else list.push({ text, mark });
  };

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      push(left, x[i], "same");
      push(right, y[j], "same");
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      push(left, x[i], "only");
      i++;
    } else {
      push(right, y[j], "only");
      j++;
    }
  }
  while (i < n) push(left, x[i++], "only");
  while (j < m) push(right, y[j++], "only");
  return { left, right };
}
