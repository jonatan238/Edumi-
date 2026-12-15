//! Conexión a SQLite y migraciones numeradas.
//! Cada migración corre dentro de una transacción; si falla, no queda nada a medias.

use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use rusqlite::{params, Connection};

pub struct Db(pub Mutex<Connection>);

impl Db {
    pub fn new(conn: Connection) -> Self {
        Db(Mutex::new(conn))
    }
}

/// Migraciones en orden. Agregar una nueva = agregar una entrada nueva, nunca editar una existente.
const MIGRATIONS: &[(i64, &str, &str)] = &[
    (
        1,
        "0001_esquema_inicial",
        include_str!("../migrations/0001_esquema_inicial.sql"),
    ),
    (
        2,
        "0002_juegos_unir",
        include_str!("../migrations/0002_juegos_unir.sql"),
    ),
];

/// Versión más alta de migración que conoce esta app.
pub fn latest_version() -> i64 {
    MIGRATIONS.iter().map(|m| m.0).max().unwrap_or(0)
}

pub fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

pub fn open(path: &Path) -> Result<Connection, String> {
    let mut conn = Connection::open(path).map_err(err)?;
    migrate(&mut conn)?;
    Ok(conn)
}

#[cfg(test)]
pub fn open_memory() -> Result<Connection, String> {
    let mut conn = Connection::open_in_memory().map_err(err)?;
    migrate(&mut conn)?;
    Ok(conn)
}

pub fn migrate(conn: &mut Connection) -> Result<(), String> {
    migrate_with(conn, MIGRATIONS)
}

/// Aplica las migraciones pendientes, una por una. Cada una es atómica: si falla, queda como si no hubiera corrido.
pub fn migrate_with(conn: &mut Connection, migrations: &[(i64, &str, &str)]) -> Result<(), String> {
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")
        .map_err(err)?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY NOT NULL,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        );",
    )
    .map_err(err)?;

    let current: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
            [],
            |row| row.get(0),
        )
        .map_err(err)?;

    for (version, name, sql) in migrations {
        if *version <= current {
            continue;
        }
        // Una migración que reconstruye una tabla con hijos en cascada arranca con "-- fk: off".
        // SQLite no deja cambiar las claves foráneas dentro de una transacción, así que se apagan antes
        // y se vuelven a encender después, aunque la migración falle.
        let sin_claves = sql.trim_start().starts_with(SIN_CLAVES);
        if sin_claves {
            conn.execute_batch("PRAGMA foreign_keys = OFF;").map_err(err)?;
        }
        let resultado = aplicar(conn, *version, name, sql, sin_claves);
        if sin_claves {
            conn.execute_batch("PRAGMA foreign_keys = ON;").map_err(err)?;
        }
        resultado?;
    }
    Ok(())
}

const SIN_CLAVES: &str = "-- fk: off";

fn aplicar(conn: &mut Connection, version: i64, name: &str, sql: &str, sin_claves: bool) -> Result<(), String> {
    let tx = conn.transaction().map_err(err)?;
    tx.execute_batch(sql)
        .map_err(|e| format!("La migración {name} falló: {e}"))?;
    if sin_claves {
        // Sin claves foráneas activas, SQLite no se queja de nada: se revisa a mano antes de confirmar.
        let rotas: i64 = tx
            .query_row("SELECT COUNT(*) FROM pragma_foreign_key_check()", [], |r| r.get(0))
            .map_err(err)?;
        if rotas > 0 {
            return Err(format!("La migración {name} dejó {rotas} referencias rotas"));
        }
    }
    tx.execute(
        "INSERT INTO schema_migrations (version, name) VALUES (?1, ?2)",
        params![version, name],
    )
    .map_err(err)?;
    tx.commit().map_err(err)
}

pub fn conn(db: &Db) -> Result<MutexGuard<'_, Connection>, String> {
    db.0.lock()
        .map_err(|_| "La base de datos no está disponible".to_string())
}

#[cfg(test)]
mod recovery_tests {
    use super::*;

    #[test]
    fn a_failed_migration_rolls_back_only_itself() {
        let mut conn = Connection::open_in_memory().unwrap();
        let broken: &[(i64, &str, &str)] = &[
            (1, "buena", "CREATE TABLE a (id INTEGER);"),
            (2, "mala", "CREATE TABLE b (id INTEGER); INSERT INTO tabla_inexistente VALUES (1);"),
        ];
        let error = migrate_with(&mut conn, broken).unwrap_err();
        assert!(error.contains("mala"), "el error nombra la migración que falló: {error}");
        let version: i64 = conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |r| r.get(0)).unwrap();
        assert_eq!(version, 1, "la migración 1 quedó aplicada y la 2 no");
        let leftover: i64 = conn.query_row("SELECT COUNT(*) FROM sqlite_master WHERE name = 'b'", [], |r| r.get(0)).unwrap();
        assert_eq!(leftover, 0, "no queda ninguna tabla a medias de la migración fallida");

        let fixed: &[(i64, &str, &str)] = &[
            (1, "buena", "CREATE TABLE a (id INTEGER);"),
            (2, "mala", "CREATE TABLE b (id INTEGER);"),
        ];
        migrate_with(&mut conn, fixed).unwrap();
        let version: i64 = conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |r| r.get(0)).unwrap();
        assert_eq!(version, 2, "al corregirla, se aplica desde donde quedó");
    }

    #[test]
    fn the_games_rebuild_keeps_every_game_and_its_children_and_accepts_unir() {
        let mut conn = Connection::open_in_memory().unwrap();
        let v1: &[(i64, &str, &str)] = &[(1, "0001_esquema_inicial", include_str!("../migrations/0001_esquema_inicial.sql"))];
        migrate_with(&mut conn, v1).unwrap();
        conn.execute("INSERT INTO games (id, name, game_type) VALUES ('g1', 'Trivia', 'trivia')", []).unwrap();
        conn.execute("INSERT INTO tags (id, name) VALUES ('t1', 'unidad 1')", []).unwrap();
        conn.execute("INSERT INTO game_tags (game_id, tag_id) VALUES ('g1', 't1')", []).unwrap();
        conn.execute("INSERT INTO game_sessions (id, game_id) VALUES ('s1', 'g1')", []).unwrap();
        assert!(conn.execute("INSERT INTO games (id, name, game_type) VALUES ('g2', 'Unir', 'unir')", []).is_err());

        migrate(&mut conn).unwrap();

        let games: i64 = conn.query_row("SELECT COUNT(*) FROM games", [], |r| r.get(0)).unwrap();
        let tags: i64 = conn.query_row("SELECT COUNT(*) FROM game_tags", [], |r| r.get(0)).unwrap();
        let sessions: i64 = conn.query_row("SELECT COUNT(*) FROM game_sessions", [], |r| r.get(0)).unwrap();
        assert_eq!((games, tags, sessions), (1, 1, 1), "la reconstrucción no borra juegos ni sus hijos");
        conn.execute("INSERT INTO games (id, name, game_type) VALUES ('g2', 'Unir', 'unir')", []).unwrap();
        let fk_on: i64 = conn.query_row("PRAGMA foreign_keys", [], |r| r.get(0)).unwrap();
        assert_eq!(fk_on, 1, "las claves foráneas vuelven a estar encendidas");
    }

    #[test]
    fn reopening_a_database_does_not_run_applied_migrations_twice() {
        let dir = std::env::temp_dir().join(format!("cos-reopen-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("viva.sqlite3");
        {
            let conn = open(&path).unwrap();
            conn.execute("INSERT INTO courses (id, name) VALUES ('c1', 'Uno')", []).unwrap();
        }
        let conn = open(&path).unwrap();
        let rows: i64 = conn.query_row("SELECT COUNT(*) FROM courses", [], |r| r.get(0)).unwrap();
        assert_eq!(rows, 1, "los datos sobreviven a reabrir la base");
        drop(conn);
        std::fs::remove_dir_all(&dir).ok();
    }
}
