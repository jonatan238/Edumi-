/**
 * Respaldo en memoria para revisar la interfaz en el navegador (solo `npm run dev`).
 * Imita los comandos de Rust sin tocar la base de datos real. Nunca se incluye en el build de producción.
 */

type Row = Record<string, unknown>;

const LINK_COLUMNS: Record<string, [string, string]> = {
  item_collections: ["item_id", "collection_id"],
  item_tags: ["item_id", "tag_id"],
  game_tags: ["game_id", "tag_id"],
  resource_tags: ["resource_id", "tag_id"],
  glossary_tags: ["glossary_entry_id", "tag_id"],
};

const tables = new Map<string, Row[]>();
const links = new Map<string, Row[]>();
const settings = new Map<string, string>([
  ["language", "es"],
  ["startView", "inicio"],
  ["visibleModules", '["inicio","cursos","ruleta","juegos","planificador","material","traductorado","biblioteca","academica","modo-clase","asistente","configuracion"]'],
  ["projectorMonitor", "0"],
  ["trashRetentionDays", "30"],
  ["backupKeep", "10"],
  ["aiProvider", ""],
  ["aiModel", ""],
  ["aiEnabled", "0"],
  ["levelScale", "MCER"],
]);

function now(): string {
  return new Date().toISOString();
}

function rowsOf(table: string): Row[] {
  let list = tables.get(table);
  if (!list) {
    list = [];
    tables.set(table, list);
  }
  return list;
}

function linksOf(linkTable: string): Row[] {
  let list = links.get(linkTable);
  if (!list) {
    list = [];
    links.set(linkTable, list);
  }
  return list;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

const backups: { name: string; path: string; bytes: number; modified_ms: number }[] = [];

export async function mockInvoke(command: string, args: Record<string, unknown> = {}): Promise<unknown> {
  switch (command) {
    case "db_list": {
      const trashed = Boolean(args.trashed);
      return rowsOf(str(args.table))
        .filter((r) => (trashed ? r.deleted_at !== null : r.deleted_at === null))
        .slice()
        .sort((a, b) => str(b.updated_at).localeCompare(str(a.updated_at)));
    }
    case "db_create": {
      const stamp = now();
      const row: Row = {
        ...(args.data as Row),
        id: crypto.randomUUID(),
        created_at: stamp,
        updated_at: stamp,
        deleted_at: null,
      };
      rowsOf(str(args.table)).push(row);
      return row;
    }
    case "db_update": {
      const row = rowsOf(str(args.table)).find((r) => r.id === args.id);
      if (!row) throw new Error("Registro no encontrado");
      Object.assign(row, args.data as Row, { updated_at: now() });
      return { ...row };
    }
    case "db_trash": {
      const row = rowsOf(str(args.table)).find((r) => r.id === args.id);
      if (row) Object.assign(row, { deleted_at: now(), updated_at: now() });
      return null;
    }
    case "db_restore": {
      const row = rowsOf(str(args.table)).find((r) => r.id === args.id);
      if (row) Object.assign(row, { deleted_at: null, updated_at: now() });
      return null;
    }
    case "db_purge": {
      const table = rowsOf(str(args.table));
      const index = table.findIndex((r) => r.id === args.id);
      if (index >= 0) table.splice(index, 1);
      for (const list of links.values()) {
        for (let i = list.length - 1; i >= 0; i -= 1) {
          if (Object.values(list[i]).includes(str(args.id))) list.splice(i, 1);
        }
      }
      return null;
    }
    case "db_links_list": {
      return linksOf(str(args.linkTable)).map((r) => ({ ...r }));
    }
    case "db_set_links": {
      const linkTable = str(args.linkTable);
      const columns = LINK_COLUMNS[linkTable];
      if (!columns) throw new Error(`Vínculo no permitido: ${linkTable}`);
      const [a, b] = columns;
      const ownerId = str(args.ownerId);
      const list = linksOf(linkTable).filter((r) => r[a] !== ownerId);
      for (const target of (args.targetIds as string[]) ?? []) {
        list.push({ [a]: ownerId, [b]: target });
      }
      links.set(linkTable, list);
      return null;
    }
    case "settings_all":
      return Object.fromEntries(settings);
    case "settings_set":
      settings.set(str(args.key), str(args.value));
      return null;
    case "backup_folder":
      return "C:/Usuarios/docente/AppData/classroom-os/respaldos (modo desarrollo)";
    case "backup_list":
      return backups;
    case "backup_create": {
      const info = { name: "classroom-os-" + new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 15) + ".sqlite3", path: "(desarrollo)", bytes: 48213, modified_ms: Date.now() };
      backups.unshift(info);
      return info;
    }
    case "backup_restore":
      return { name: "copia-previa.sqlite3", path: "(desarrollo)", bytes: 0, modified_ms: Date.now() };
    case "import_file":
      return str(args.source);
    case "open_resource":
      return null;
    case "read_text_file":
    case "write_text_file":
      throw new Error("Los archivos se leen y guardan en la aplicación de escritorio.");
    case "path_exists":
      return false;
    case "session_view":
      return null;
    case "session_monitors":
      return [{ index: 0, name: "Monitor de desarrollo", x: 0, y: 0, width: 1920, height: 1080, primary: true }];
    case "session_start":
    case "session_command":
    case "session_end":
    case "session_open_projector":
    case "session_close_projector":
      return null;
    default:
      throw new Error(`Comando no disponible en el modo de desarrollo: ${command}`);
  }
}

/** Datos de ejemplo inspirados en las capturas del documento (solo en desarrollo). */
function seedDemo() {
  const at = (days: number, hour: number, minute = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const day = (days: number) => at(days, 0).slice(0, 10);
  const put = (table: string, row: Row) => {
    const stamp = now();
    const full = { id: crypto.randomUUID(), created_at: stamp, updated_at: stamp, deleted_at: null, ...row };
    rowsOf(table).push(full);
    return full;
  };

  const c1 = put("courses", { name: "Inglés · 3° B", institution: "Escuela N° 12", level: "A2", division: "B", shift: "Turno mañana", notes: "", archived: 0 });
  const c2 = put("courses", { name: "Inglés · 2° A", institution: "Escuela N° 12", level: "A1", division: "A", shift: "Turno mañana", notes: "", archived: 0 });
  const c3 = put("courses", { name: "Inglés · 1° C", institution: "Colegio San Martín", level: "A1", division: "C", shift: "Turno tarde", notes: "", archived: 0 });
  put("courses", { name: "Inglés · 4° A", institution: "Escuela N° 9", level: "B1", division: "A", shift: "Turno mañana", notes: "", archived: 1 });
  const names = ["Agustina Benítez", "Bautista Romero", "Camila Ferreyra", "Delfina Acosta", "Emilia Sosa", "Franco Medina", "Joaquín Ríos", "Lucía Herrera", "Mateo Giménez", "Tomás Vera", "Valentina Ruiz", "Santiago Paz", "Martina Pérez", "Benjamín Silva", "Julieta Núñez", "Felipe Ortiz", "Renata Castro", "Ignacio Benítez", "Olivia Torres", "Lorenzo Flores", "Catalina Vega", "Lautaro Moreno", "Mía Gómez", "Emma Domínguez", "Thiago Aguirre", "Sofía López"];
  names.forEach((n, i) => put("students", { course_id: c1.id, name: n, active: i === 4 || i === 10 ? 0 : 1 }));
  ["Unidad 3 · Past Simple", "Unidad 4 · Present Perfect", "Unidad 5 · Future"].forEach((n, i) => put("units", { course_id: c1.id, name: n, position: i }));
  put("students", { course_id: c2.id, name: "Ana Suárez", active: 1 });
  put("students", { course_id: c3.id, name: "Nicolás Gil", active: 1 });

  const pp = put("collections", { name: "Present Perfect", description: "Vocabulary & Grammar", language: "EN", level: "B1", course_id: c1.id, favorite: 1 });
  put("collections", { name: "Food vocabulary", description: "", language: "EN", level: "A2", course_id: c2.id, favorite: 0 });
  put("collections", { name: "Irregular verbs", description: "", language: "EN", level: "A2", course_id: c2.id, favorite: 0 });
  put("collections", { name: "Animals", description: "", language: "EN", level: "A1", course_id: c3.id, favorite: 0 });
  put("collections", { name: "Jobs", description: "", language: "EN", level: "A2", course_id: null, favorite: 0 });

  const itemRows: [string, Record<string, unknown>][] = [
    ["pregunta", { enunciado: "What is the past participle of “go”?", respuesta_correcta: "gone", opciones_incorrectas: "went | goes | going" }],
    ["oracion", { texto: "She [has lived/'s lived] in Paris since 2020.", explicacion: "Present perfect: la acción empezó en el pasado y continúa hoy." }],
    ["afirmacion", { texto: "“For” is used with a point in time.", valor: "falso", explicacion: "For se usa con duración; since, con un punto en el tiempo." }],
    ["par", { elemento_a: "since", elemento_b: "a point in time", tipo_relacion: "definicion" }],
    ["oracion", { texto: "They [have never been/never were] to London." }],
    ["palabra", { texto: "experience", pista: "Lo que aprendés al vivir algo" }],
  ];
  itemRows.forEach(([type, data], i) => {
    const item = put("items", { item_type: type, language: "EN", level: "B1", difficulty: "media", course_id: c1.id, unit_id: null, source: "manual", favorite: i === 0 ? 1 : 0, data: JSON.stringify(data) });
    linksOf("item_collections").push({ item_id: item.id, collection_id: pp.id });
  });

  const trivia = put("games", { name: "Trivia · Present Perfect", game_type: "trivia", course_id: c1.id, unit_id: null, collection_id: pp.id, config: JSON.stringify({ timerMinutes: 5 }), favorite: 1, last_used_at: at(-2, 12) });
  put("games", { name: "Irregular verbs", game_type: "verdadero_falso", course_id: c2.id, unit_id: null, collection_id: null, config: "{}", favorite: 0, last_used_at: at(-2, 12) });
  put("games", { name: "Food vocabulary", game_type: "memory", course_id: c2.id, unit_id: null, collection_id: null, config: "{}", favorite: 0, last_used_at: at(-3, 12) });
  put("games", { name: "Animals", game_type: "ahorcado", course_id: c3.id, unit_id: null, collection_id: null, config: "{}", favorite: 0, last_used_at: at(-4, 12) });
  put("games", { name: "Jobs and occupations", game_type: "taboo", course_id: c3.id, unit_id: null, collection_id: null, config: "{}", favorite: 0, last_used_at: at(-4, 12) });
  put("games", { name: "Repaso Unidad 3", game_type: "jeopardy", course_id: c1.id, unit_id: null, collection_id: null, config: "{}", favorite: 0, last_used_at: at(-5, 12) });
  void trivia;

  const materia = put("subjects", { name: "Fonética y Fonología", notes: "" });
  const gram = put("subjects", { name: "Gramática Inglesa", notes: "" });
  put("subjects", { name: "Didáctica General", notes: "" });
  put("tasks", { title: "TP Fonética II", description: "", due_date: day(3), subject_id: materia.id, priority: "alta", status: "pendiente" });
  put("tasks", { title: "Leer capítulo 5", description: "", due_date: day(5), subject_id: null, priority: "media", status: "pendiente" });
  put("tasks", { title: "Glosario jurídico", description: "", due_date: day(9), subject_id: null, priority: "media", status: "pendiente" });
  put("tasks", { title: "Resumen unidad 3", description: "", due_date: day(-2), subject_id: gram.id, priority: "baja", status: "hecha" });
  put("evaluations", { title: "Parcial de Gramática", kind: "parcial", date: day(6), subject_id: gram.id });
  put("evaluations", { title: "Final de Didáctica", kind: "final", date: day(13), subject_id: null });

  put("calendar_events", { title: "3° B · Present Perfect", category: "clase", starts_at: at(0, 14), ends_at: at(0, 14, 40), course_id: c1.id, subject_id: null, lesson_plan_id: null, notes: "" });
  put("calendar_events", { title: "2° A · Food vocabulary", category: "clase", starts_at: at(1, 10), ends_at: at(1, 10, 40), course_id: c2.id, subject_id: null, lesson_plan_id: null, notes: "" });
  put("calendar_events", { title: "3° B · Reading comprehension", category: "clase", starts_at: at(2, 8), ends_at: at(2, 9, 20), course_id: c1.id, subject_id: null, lesson_plan_id: null, notes: "" });
  put("calendar_events", { title: "Fonética II · entrega", category: "entrega", starts_at: at(3, 8), ends_at: at(3, 8, 30), course_id: null, subject_id: materia.id, lesson_plan_id: null, notes: "" });
  put("calendar_events", { title: "Turno médico", category: "personal", starts_at: at(4, 16), ends_at: at(4, 17), course_id: null, subject_id: null, lesson_plan_id: null, notes: "" });

  const plan = put("lesson_plans", { name: "Present Perfect · 3° B", course_id: c1.id, unit_id: null, level: "B1", objectives: "Que los alumnos usen el present perfect con since y for para hablar de experiencias que continúan.", contents: "Present perfect, since/for", duration_min: 40, starts_at: at(0, 14), opening: "Warm-up: ruleta de preguntas", development: "Explicación con ejemplos; trivia", closing: "Exit ticket: completar espacios", activities: JSON.stringify([{ phase: "Inicio", title: "Warm-up: ruleta de preguntas", minutes: 5 }, { phase: "Desarrollo", title: "Explicación con ejemplos", minutes: 10 }, { phase: "Desarrollo", title: "Trivia · Present Perfect", minutes: 15 }, { phase: "Cierre", title: "Exit ticket: completar espacios", minutes: 10 }]), resources: "", observations: "", template_id: null });
  void plan;

  put("resources", { name: "Gramática inglesa · Swan", path: "C:/Recursos/Swan.pdf", modality: "externa", kind: "pdf", folder: "Profesorado/Gramática", favorite: 1, notes: "", course_id: null, lesson_plan_id: null });
  put("resources", { name: "Apuntes Present Perfect", path: "C:/Recursos/Apuntes.docx", modality: "externa", kind: "docx", folder: "Profesorado/Gramática", favorite: 0, notes: "", course_id: null, lesson_plan_id: null });
  put("resources", { name: "Listening Unit 4", path: "C:/Recursos/Listening4.mp3", modality: "externa", kind: "mp3", folder: "Material educativo/Primer año", favorite: 0, notes: "", course_id: null, lesson_plan_id: null });
  put("resources", { name: "Tenses overview", path: "C:/no-existe/Tenses.pptx", modality: "externa", kind: "pptx", folder: "Profesorado/Gramática", favorite: 0, notes: "", course_id: null, lesson_plan_id: null });

  put("glossary_entries", { term: "shall", equivalent: "deberá", language_pair: "EN-ES", definition: "Obligación en textos jurídicos", context: "Contratos", examples: "", topic: "Jurídico", notes: "", source: "", favorite: 1 });
  put("glossary_entries", { term: "actually", equivalent: "en realidad", language_pair: "EN-ES", definition: "No significa «actualmente»", context: "", examples: "", topic: "Falso amigo", notes: "", source: "", favorite: 0 });
}

seedDemo();
