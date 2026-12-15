-- fk: off
-- Agrega el tipo de juego «unir» (Unir con flechas). SQLite no permite cambiar un CHECK existente:
-- la tabla se reconstruye con los mismos datos. Las tablas hijas (game_tags, game_sessions) no se tocan,
-- por eso esta migración corre con las claves foráneas apagadas.
CREATE TABLE games_nuevo (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  game_type TEXT NOT NULL CHECK (game_type IN (
    'trivia', 'verdadero_falso', 'completar_espacios', 'ordenar_oraciones', 'detectar_errores',
    'jeopardy', 'memory', 'ahorcado', 'taboo', 'escape_room', 'unir'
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

INSERT INTO games_nuevo (id, name, game_type, course_id, unit_id, collection_id, config, favorite, last_used_at, created_at, updated_at, deleted_at)
  SELECT id, name, game_type, course_id, unit_id, collection_id, config, favorite, last_used_at, created_at, updated_at, deleted_at
  FROM games;

DROP TABLE games;

ALTER TABLE games_nuevo RENAME TO games;
