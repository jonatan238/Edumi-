/**
 * Importación y exportación de ítems (sección 14). Todo se valida antes de escribir en la base (RF-09).
 * Un juego o colección exportado nunca incluye nombres de alumnos.
 */

import { ITEM_FIELDS, ITEM_TYPES, validateItemData, type ItemType } from "./items";
import { parseCsv } from "./csv";

export const EXPORT_FORMAT = "classroom-os.items";
export const EXPORT_VERSION = 1;

export interface ValidItem {
  item_type: ItemType;
  language: string;
  level: string;
  difficulty: string;
  data: Record<string, unknown>;
}

export interface ImportReport {
  valid: ValidItem[];
  errors: { line: number; message: string }[];
}

const COMMON_COLUMNS = ["tipo", "idioma", "nivel", "dificultad"];

/** Lee un CSV de ítems: la columna «tipo» indica el tipo y el resto de las columnas, sus campos. */
export function parseItemsCsv(text: string): ImportReport {
  const table = parseCsv(text);
  if (!table.headers.includes("tipo")) throw new Error("El CSV necesita una columna «tipo» (pregunta, afirmacion, oracion, par o palabra).");
  const valid: ValidItem[] = [];
  const errors: { line: number; message: string }[] = [];
  table.rows.forEach((row, index) => {
    const line = index + 2;
    const type = row.tipo as ItemType;
    if (!(ITEM_TYPES as readonly string[]).includes(type)) {
      errors.push({ line, message: `Tipo «${row.tipo}» no válido.` });
      return;
    }
    const data: Record<string, unknown> = {};
    for (const field of ITEM_FIELDS[type]) {
      if (row[field.key] !== undefined) data[field.key] = row[field.key];
    }
    const problems = validateItemData(type, data);
    if (problems.length > 0) {
      errors.push({ line, message: problems[0] });
      return;
    }
    valid.push({ item_type: type, language: row.idioma || "en", level: row.nivel || "", difficulty: row.dificultad || "", data });
  });
  return { valid, errors };
}

/** Columnas que acepta el CSV de ítems (para mostrarlas en la ayuda). */
export function itemCsvColumns(): string[] {
  const fields = new Set<string>();
  for (const type of ITEM_TYPES) for (const f of ITEM_FIELDS[type]) fields.add(f.key);
  return [...COMMON_COLUMNS, ...fields];
}

export interface ExportedItems {
  format: typeof EXPORT_FORMAT;
  version: number;
  collection: { name: string; description: string };
  items: { item_type: ItemType; language: string; level: string; difficulty: string; data: Record<string, unknown> }[];
}

export function buildExport(collection: { name: string; description: string }, items: ValidItem[]): ExportedItems {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, collection, items: items.map((i) => ({ ...i })) };
}

/** Lee un JSON exportado por la app. Rechaza formatos de otra versión antes de tocar la base. */
export function parseExport(text: string): { collection: { name: string; description: string }; items: ValidItem[] } {
  let parsed: Partial<ExportedItems>;
  try {
    parsed = JSON.parse(text) as Partial<ExportedItems>;
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  if (parsed.format !== EXPORT_FORMAT) throw new Error("El archivo no fue exportado desde Classroom OS.");
  if (parsed.version !== EXPORT_VERSION) throw new Error(`Versión de formato ${String(parsed.version)} no compatible con esta versión de la app.`);
  if (!Array.isArray(parsed.items)) throw new Error("El archivo no tiene la lista de ítems.");
  const items: ValidItem[] = [];
  parsed.items.forEach((raw, index) => {
    const type = raw.item_type as ItemType;
    if (!(ITEM_TYPES as readonly string[]).includes(type)) throw new Error(`El ítem ${index + 1} tiene un tipo no válido.`);
    const data = (raw.data ?? {}) as Record<string, unknown>;
    const problems = validateItemData(type, data);
    if (problems.length > 0) throw new Error(`El ítem ${index + 1}: ${problems[0]}`);
    items.push({ item_type: type, language: raw.language || "en", level: raw.level || "", difficulty: raw.difficulty || "", data });
  });
  return { collection: { name: parsed.collection?.name || "Colección importada", description: parsed.collection?.description || "" }, items };
}
