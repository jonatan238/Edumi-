//! Lista blanca de tablas y columnas que el frontend puede escribir.
//! Ninguna consulta se arma con texto libre: nombres de tabla y columna
//! siempre salen de estas constantes.

pub struct TableSpec {
    pub name: &'static str,
    /// Columnas escribibles (sin id ni marcas de tiempo).
    pub columns: &'static [&'static str],
    /// Columnas que no pueden quedar vacías.
    pub required: &'static [&'static str],
}

pub struct LinkSpec {
    pub name: &'static str,
    /// Columna del registro dueño del vínculo (p. ej. item_id).
    pub a: &'static str,
    /// Columna del registro vinculado (p. ej. collection_id).
    pub b: &'static str,
}

pub const TABLES: &[TableSpec] = &[
    TableSpec { name: "courses", columns: &["name", "institution", "level", "division", "shift", "notes", "archived"], required: &["name"] },
    TableSpec { name: "students", columns: &["course_id", "name", "active"], required: &["course_id", "name"] },
    TableSpec { name: "units", columns: &["course_id", "name", "position"], required: &["course_id", "name"] },
    TableSpec { name: "items", columns: &["item_type", "language", "level", "difficulty", "course_id", "unit_id", "source", "favorite", "data"], required: &["item_type", "data"] },
    TableSpec { name: "collections", columns: &["name", "description", "language", "level", "course_id", "favorite"], required: &["name"] },
    TableSpec { name: "tags", columns: &["name"], required: &["name"] },
    TableSpec { name: "games", columns: &["name", "game_type", "course_id", "unit_id", "collection_id", "config", "favorite", "last_used_at"], required: &["name", "game_type"] },
    TableSpec { name: "game_sessions", columns: &["game_id", "state", "finished_at"], required: &["game_id"] },
    TableSpec { name: "lesson_templates", columns: &["name", "structure"], required: &["name"] },
    TableSpec { name: "lesson_plans", columns: &["name", "course_id", "unit_id", "level", "objectives", "contents", "duration_min", "starts_at", "opening", "development", "closing", "activities", "resources", "observations", "template_id"], required: &["name"] },
    TableSpec { name: "calendar_events", columns: &["title", "category", "starts_at", "ends_at", "course_id", "subject_id", "lesson_plan_id", "notes"], required: &["title", "category", "starts_at"] },
    TableSpec { name: "resources", columns: &["name", "path", "modality", "kind", "folder", "favorite", "notes", "course_id", "lesson_plan_id"], required: &["name", "path", "modality"] },
    TableSpec { name: "subjects", columns: &["name", "notes"], required: &["name"] },
    TableSpec { name: "tasks", columns: &["title", "description", "due_date", "subject_id", "priority", "status"], required: &["title"] },
    TableSpec { name: "evaluations", columns: &["title", "kind", "date", "subject_id"], required: &["title", "date"] },
    TableSpec { name: "glossary_entries", columns: &["term", "equivalent", "language_pair", "definition", "context", "examples", "topic", "notes", "source", "favorite"], required: &["term", "equivalent"] },
    TableSpec { name: "ai_conversations", columns: &["title", "context_ref", "messages"], required: &["title"] },
];

pub const LINKS: &[LinkSpec] = &[
    LinkSpec { name: "item_collections", a: "item_id", b: "collection_id" },
    LinkSpec { name: "item_tags", a: "item_id", b: "tag_id" },
    LinkSpec { name: "game_tags", a: "game_id", b: "tag_id" },
    LinkSpec { name: "resource_tags", a: "resource_id", b: "tag_id" },
    LinkSpec { name: "glossary_tags", a: "glossary_entry_id", b: "tag_id" },
];

pub fn table(name: &str) -> Result<&'static TableSpec, String> {
    TABLES
        .iter()
        .find(|t| t.name == name)
        .ok_or_else(|| format!("Tabla no permitida: {name}"))
}

pub fn link(name: &str) -> Result<&'static LinkSpec, String> {
    LINKS
        .iter()
        .find(|l| l.name == name)
        .ok_or_else(|| format!("Vínculo no permitido: {name}"))
}

/// Tipos de ítem y los campos mínimos de `data` que exige cada uno (sección 9.1).
pub const ITEM_TYPES: &[(&str, &[&str])] = &[
    ("pregunta", &["enunciado", "respuesta_correcta"]),
    ("afirmacion", &["texto"]),
    ("oracion", &["texto"]),
    ("par", &["elemento_a", "elemento_b", "tipo_relacion"]),
    ("palabra", &["texto"]),
];
