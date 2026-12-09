-- Classroom OS · esquema inicial (capa 1, versión 0.1).
-- Entidades según la sección 12.3 del documento maestro.
-- Todas las tablas de contenido tienen created_at, updated_at y deleted_at (papelera).

CREATE TABLE courses (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  institution TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  division TEXT NOT NULL DEFAULT '',
  shift TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE students (
  id TEXT PRIMARY KEY NOT NULL,
  course_id TEXT NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);
CREATE INDEX idx_students_course ON students (course_id);

CREATE TABLE units (
  id TEXT PRIMARY KEY NOT NULL,
  course_id TEXT NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);
CREATE INDEX idx_units_course ON units (course_id);

CREATE TABLE items (
  id TEXT PRIMARY KEY NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('pregunta', 'afirmacion', 'oracion', 'par', 'palabra')),
  language TEXT NOT NULL DEFAULT 'en',
  level TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT '',
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  unit_id TEXT REFERENCES units (id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  data TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);
CREATE INDEX idx_items_type ON items (item_type);

CREATE TABLE collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  level TEXT NOT NULL DEFAULT '',
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE item_collections (
  item_id TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  collection_id TEXT NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  PRIMARY KEY (item_id, collection_id)
);
CREATE INDEX idx_item_collections_collection ON item_collections (collection_id);

CREATE TABLE item_tags (
  item_id TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (item_id, tag_id)
);

CREATE TABLE games (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  game_type TEXT NOT NULL CHECK (game_type IN (
    'trivia', 'verdadero_falso', 'completar_espacios', 'ordenar_oraciones', 'detectar_errores',
    'jeopardy', 'memory', 'ahorcado', 'taboo', 'escape_room'
  )),
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  unit_id TEXT REFERENCES units (id) ON DELETE SET NULL,
  collection_id TEXT REFERENCES collections (id) ON DELETE SET NULL,
  config TEXT NOT NULL DEFAULT '{}',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  last_used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE game_tags (
  game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (game_id, tag_id)
);

CREATE TABLE game_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT '{}',
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE subjects (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date TEXT,
  subject_id TEXT REFERENCES subjects (id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'media' CHECK (priority IN ('alta', 'media', 'baja')),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'hecha')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);
CREATE INDEX idx_tasks_due ON tasks (due_date);

CREATE TABLE evaluations (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'parcial' CHECK (kind IN ('parcial', 'final')),
  date TEXT NOT NULL,
  subject_id TEXT REFERENCES subjects (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE lesson_templates (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  structure TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE lesson_plans (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  unit_id TEXT REFERENCES units (id) ON DELETE SET NULL,
  level TEXT NOT NULL DEFAULT '',
  objectives TEXT NOT NULL DEFAULT '',
  contents TEXT NOT NULL DEFAULT '',
  duration_min INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT,
  opening TEXT NOT NULL DEFAULT '',
  development TEXT NOT NULL DEFAULT '',
  closing TEXT NOT NULL DEFAULT '',
  activities TEXT NOT NULL DEFAULT '[]',
  resources TEXT NOT NULL DEFAULT '',
  observations TEXT NOT NULL DEFAULT '',
  template_id TEXT REFERENCES lesson_templates (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE calendar_events (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('clase', 'actividad', 'materia', 'entrega', 'examen', 'personal')),
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  subject_id TEXT REFERENCES subjects (id) ON DELETE SET NULL,
  lesson_plan_id TEXT REFERENCES lesson_plans (id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);
CREATE INDEX idx_events_start ON calendar_events (starts_at);

CREATE TABLE resources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  modality TEXT NOT NULL CHECK (modality IN ('externa', 'administrada')),
  kind TEXT NOT NULL DEFAULT '',
  folder TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  notes TEXT NOT NULL DEFAULT '',
  course_id TEXT REFERENCES courses (id) ON DELETE SET NULL,
  lesson_plan_id TEXT REFERENCES lesson_plans (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE resource_tags (
  resource_id TEXT NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (resource_id, tag_id)
);

CREATE TABLE glossary_entries (
  id TEXT PRIMARY KEY NOT NULL,
  term TEXT NOT NULL,
  equivalent TEXT NOT NULL,
  language_pair TEXT NOT NULL DEFAULT 'en-es',
  definition TEXT NOT NULL DEFAULT '',
  context TEXT NOT NULL DEFAULT '',
  examples TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE glossary_tags (
  glossary_entry_id TEXT NOT NULL REFERENCES glossary_entries (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (glossary_entry_id, tag_id)
);

CREATE TABLE ai_conversations (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  context_ref TEXT NOT NULL DEFAULT '',
  messages TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Preferencias iniciales. Sin credenciales: la API Key vivirá en el Administrador de credenciales de Windows.
INSERT INTO settings (key, value) VALUES
  ('language', 'es'),
  ('startView', 'inicio'),
  ('visibleModules', '["inicio","cursos","ruleta","juegos","planificador","material","traductorado","biblioteca","academica","modo-clase","asistente","configuracion"]'),
  ('projectorMonitor', '0'),
  ('trashRetentionDays', '30'),
  ('backupKeep', '10'),
  ('aiProvider', ''),
  ('aiModel', ''),
  ('aiEnabled', '0'),
  ('levelScale', 'MCER');
