import { db, type Row } from "./db";
import { toFlag } from "./format";

/** Todo lo de ejemplo lleva este sufijo, así se puede quitar sin tocar lo que cargó la docente. */
export const SAMPLE_SUFFIX = " (ejemplo)";

const SAMPLE_TABLES = ["calendar_events", "lesson_plans", "students", "courses"] as const;

function nameOf(row: Row): string {
  return String(row.name ?? row.title ?? "");
}

/** Carga un curso, cuatro alumnos, una planificación y un evento de calendario para probar la app. */
export async function loadSampleData(): Promise<void> {
  if (await hasSampleData()) throw new Error("Ya hay datos de ejemplo cargados. Quitalos antes de volver a cargarlos.");
  const course = await db.create("courses", { name: `3° A${SAMPLE_SUFFIX}`, level: "B1", shift: "mañana" });
  for (const name of ["Ana", "Bruno", "Carla", "Dante"]) {
    await db.create("students", { course_id: course.id, name: `${name}${SAMPLE_SUFFIX}`, active: toFlag(true) });
  }
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const plan = await db.create("lesson_plans", {
    name: `Present Perfect${SAMPLE_SUFFIX}`,
    course_id: course.id,
    level: "B1",
    objectives: "Que los alumnos usen el present perfect para hablar de experiencias.",
    contents: "Have/has + participio. Ever, never, already, yet.",
    duration_min: 50,
    activities: JSON.stringify([
      { phase: "Inicio", title: "Preguntas de calentamiento", minutes: 10 },
      { phase: "Desarrollo", title: "Trivia de present perfect", minutes: 25 },
      { phase: "Cierre", title: "Una frase por alumno", minutes: 10 },
    ]),
  });
  await db.create("calendar_events", {
    title: `Present Perfect${SAMPLE_SUFFIX}`,
    category: "clase",
    starts_at: tomorrow.toISOString(),
    course_id: course.id,
    lesson_plan_id: plan.id,
  });
}

/** Quita los registros de ejemplo (los mueve a la papelera). Devuelve cuántos quitó. */
export async function removeSampleData(): Promise<number> {
  let removed = 0;
  for (const table of SAMPLE_TABLES) {
    const rows = await db.list(table);
    for (const row of rows) {
      if (nameOf(row).endsWith(SAMPLE_SUFFIX)) {
        await db.trash(table, String(row.id));
        removed += 1;
      }
    }
  }
  return removed;
}

/** Indica si hay datos de ejemplo cargados. */
export async function hasSampleData(): Promise<boolean> {
  const courses = await db.list("courses");
  return courses.some((c) => nameOf(c).endsWith(SAMPLE_SUFFIX));
}
