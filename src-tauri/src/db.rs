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
const MIGRATIONS: &[(i64, &str, &str)] = &[(
    1,
    "0001_esquema_inicial",
    include_str!("../migrations/0001_esquema_inicial.sql"),
)];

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

    for (version, name, sql) in MIGRATIONS {
        if *version <= current {
            continue;
        }
        let tx = conn.transaction().map_err(err)?;
        tx.execute_batch(sql)
            .map_err(|e| format!("La migración {name} falló: {e}"))?;
        tx.execute(
            "INSERT INTO schema_migrations (version, name) VALUES (?1, ?2)",
            params![version, name],
        )
        .map_err(err)?;
        tx.commit().map_err(err)?;
    }
    Ok(())
}

pub fn conn(db: &Db) -> Result<MutexGuard<'_, Connection>, String> {
    db.0.lock()
        .map_err(|_| "La base de datos no está disponible".to_string())
}
