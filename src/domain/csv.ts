/** CSV local: lectura y escritura sin dependencias (sección 13.6: se valida formato y tamaño antes de procesar). */

export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB
export const MAX_IMPORT_ROWS = 2000;

export interface CsvTable {
  headers: string[];
  rows: Record<string, string>[];
}

/** Detecta el separador (coma o punto y coma) mirando la primera línea. */
function detectDelimiter(firstLine: string): string {
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ";" : ",";
}

/** Parser con comillas dobles (RFC 4180 básico). Devuelve error legible si el formato no es válido. */
export function parseCsv(text: string): CsvTable {
  if (text.length > MAX_IMPORT_BYTES) throw new Error("El archivo supera 1 MB. Dividilo en partes más chicas.");
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);

  const records: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (quoted) throw new Error("Hay comillas sin cerrar en el archivo.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    records.push(row);
  }
  const nonEmpty = records.filter((r) => r.some((c) => c.trim() !== ""));
  if (nonEmpty.length === 0) throw new Error("El archivo está vacío.");

  const headers = nonEmpty[0].map((h) => h.trim().toLowerCase());
  if (headers.some((h) => h === "")) throw new Error("La primera fila tiene columnas sin nombre.");
  const body = nonEmpty.slice(1);
  if (body.length > MAX_IMPORT_ROWS) throw new Error(`El archivo tiene más de ${MAX_IMPORT_ROWS} filas.`);

  const rows = body.map((cells, index) => {
    if (cells.length > headers.length) throw new Error(`La fila ${index + 2} tiene más columnas que el encabezado.`);
    const out: Record<string, string> = {};
    headers.forEach((h, i) => {
      out[h] = (cells[i] ?? "").trim();
    });
    return out;
  });
  return { headers, rows };
}

function escapeCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Escribe filas a CSV con separador coma y BOM para que Excel lo abra con tildes. */
export function toCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const lines = [headers.join(","), ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(","))];
  return "\uFEFF" + lines.join("\r\n");
}
