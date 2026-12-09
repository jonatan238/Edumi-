import { db, errorText } from "./db";

/** Tablas con papelera y su nombre visible. */
export const TRASH_TABLES: { table: string; label: string }[] = [
  { table: "courses", label: "Curso" },
  { table: "students", label: "Alumno" },
  { table: "units", label: "Unidad" },
  { table: "items", label: "Ítem" },
  { table: "collections", label: "Colección" },
  { table: "games", label: "Juego" },
  { table: "lesson_plans", label: "Planificación" },
  { table: "calendar_events", label: "Evento" },
  { table: "resources", label: "Recurso" },
  { table: "subjects", label: "Materia" },
  { table: "tasks", label: "Tarea" },
  { table: "evaluations", label: "Evaluación" },
  { table: "glossary_entries", label: "Término" },
];

/** Vacía de la papelera lo que superó el período de conservación (RF-03, valor configurable). */
export async function purgeExpiredTrash(retentionDays: number): Promise<number> {
  const limit = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let purged = 0;
  for (const { table } of TRASH_TABLES) {
    try {
      const rows = await db.list(table, true);
      for (const row of rows) {
        const deleted = Date.parse(String(row.deleted_at ?? ""));
        if (!Number.isNaN(deleted) && deleted < limit) {
          await db.purge(table, row.id);
          purged++;
        }
      }
    } catch (e) {
      // Un ítem que todavía está en un juego no se borra: se conserva y se informa en Configuración.
      console.warn(`Papelera (${table}): ${errorText(e)}`);
    }
  }
  return purged;
}
