//! Borrado completo de los datos de la docente (decisión de la auditoría).
//!
//! Qué borra: todo el contenido de la base (tablas, vínculos y preferencias), las copias de la
//! Biblioteca, los respaldos y los registros de errores. Qué conserva: el esquema y el historial de
//! migraciones, para que la app siga funcionando después del borrado.
//!
//! Garantías y límites:
//! - Pide la frase de confirmación exacta y se niega si hay una clase en curso.
//! - Con `secure_delete` activo, SQLite sobrescribe con ceros las páginas liberadas; después se
//!   compacta la base y se vacía el WAL.
//! - Los archivos se eliminan con `remove_file`. En discos SSD o con copias de sombra de Windows,
//!   el sistema operativo puede conservar fragmentos. Edumi no promete un borrado forense.

use std::fs;
use std::path::Path;

use rusqlite::Connection;
use tauri::{AppHandle, Manager, State};

use crate::db::{conn, err, Db};
use crate::schema;
use crate::session::SessionState;

/// Frase que la docente debe escribir para confirmar. Evita un borrado por accidente.
pub const CONFIRMATION: &str = "BORRAR TODO";

/// Vacía todas las tablas de contenido, vínculos y preferencias. Conserva `schema_migrations`.
pub fn erase_database(db: &mut Connection) -> Result<(), String> {
    db.execute_batch("PRAGMA secure_delete = ON;").map_err(err)?;
    {
        let tx = db.transaction().map_err(err)?;
        for link in schema::LINKS {
            tx.execute(&format!("DELETE FROM \"{}\"", link.name), []).map_err(err)?;
        }
        // En orden inverso: los hijos (que referencian a otras tablas) se borran antes que sus padres.
        for table in schema::TABLES.iter().rev() {
            tx.execute(&format!("DELETE FROM \"{}\"", table.name), []).map_err(err)?;
        }
        tx.execute("DELETE FROM settings", []).map_err(err)?;
        tx.commit().map_err(err)?;
    }
    db.execute_batch("VACUUM; PRAGMA wal_checkpoint(TRUNCATE);").map_err(err)?;
    Ok(())
}

/// Borra los archivos sueltos de una carpeta (sin tocar subcarpetas ni la carpeta misma).
/// Devuelve cuántos archivos borró. Una carpeta que no existe no es un error.
pub fn remove_files_in(dir: &Path) -> Result<usize, String> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(_) => return Ok(0),
    };
    let mut removed = 0;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            fs::remove_file(&path).map_err(|e| format!("No se pudo borrar {}: {e}", path.display()))?;
            removed += 1;
        }
    }
    Ok(removed)
}

/// Borra la base y los archivos de la carpeta de datos (Biblioteca, respaldos y registros).
pub fn erase_all(db: &mut Connection, data_dir: &Path) -> Result<(), String> {
    erase_database(db)?;
    remove_files_in(&data_dir.join("biblioteca"))?;
    remove_files_in(&data_dir.join("respaldos"))?;
    // Solo los registros de errores: el archivo de la base y su WAL están en esa misma carpeta y no se tocan.
    for name in ["registro.log", "registro.anterior.log"] {
        let log = data_dir.join(name);
        if log.is_file() {
            fs::remove_file(&log).map_err(|e| format!("No se pudo borrar el registro: {e}"))?;
        }
    }
    Ok(())
}

/// Comando: borrado completo tras confirmar con la frase exacta. Sin clase en curso.
#[tauri::command]
pub fn erase_all_data(
    app: AppHandle,
    db: State<'_, Db>,
    session: State<'_, SessionState>,
    confirmation: String,
) -> Result<(), String> {
    if confirmation.trim() != CONFIRMATION {
        return Err(format!("Para confirmar, escribí exactamente {CONFIRMATION}."));
    }
    {
        let active = session.0.lock().map_err(|_| "La sesión no está disponible".to_string())?;
        if active.is_some() {
            return Err("Hay una clase en curso en Modo clase. Terminala antes de borrar los datos.".into());
        }
    }
    let dir = app.path().app_data_dir().map_err(err)?;
    let mut guard = conn(&db)?;
    erase_all(&mut guard, &dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seeded() -> Connection {
        let db = crate::db::open_memory().unwrap();
        db.execute_batch(
            "INSERT INTO courses (id, name) VALUES ('c1', 'Inglés · 3° B');
             INSERT INTO students (id, course_id, name) VALUES ('s1', 'c1', 'Ana');
             INSERT INTO collections (id, name) VALUES ('col1', 'Verbos');
             INSERT INTO items (id, item_type, data) VALUES ('i1', 'pregunta', '{}');
             INSERT INTO item_collections (item_id, collection_id) VALUES ('i1', 'col1');
             INSERT INTO games (id, name, game_type, collection_id) VALUES ('g1', 'Trivia', 'trivia', 'col1');
             INSERT INTO resources (id, name, path, modality) VALUES ('r1', 'Guía', 'C:/x/guia.pdf', 'externa');
             INSERT INTO settings (key, value) VALUES ('backupKeep', '5') ON CONFLICT(key) DO UPDATE SET value = excluded.value;",
        )
        .unwrap();
        db
    }

    fn count(db: &Connection, table: &str) -> i64 {
        db.query_row(&format!("SELECT COUNT(*) FROM \"{table}\""), [], |r| r.get(0)).unwrap()
    }

    #[test]
    fn erase_database_empties_every_content_table_and_keeps_the_schema() {
        let mut db = seeded();
        assert!(count(&db, "courses") > 0);
        erase_database(&mut db).unwrap();
        for table in schema::TABLES {
            assert_eq!(count(&db, table.name), 0, "{} debe quedar vacía", table.name);
        }
        for link in schema::LINKS {
            assert_eq!(count(&db, link.name), 0, "{} debe quedar vacía", link.name);
        }
        assert_eq!(count(&db, "settings"), 0);
        assert!(count(&db, "schema_migrations") > 0, "el historial de migraciones se conserva");
        // La base sigue utilizable después del borrado.
        db.execute("INSERT INTO courses (id, name) VALUES ('nuevo', 'Otra clase')", []).unwrap();
        assert_eq!(count(&db, "courses"), 1);
    }

    #[test]
    fn erase_all_removes_library_backups_and_logs_but_keeps_folders() {
        let dir = std::env::temp_dir().join(format!("cos-erase-{}", uuid::Uuid::new_v4()));
        let library = dir.join("biblioteca");
        let backups = dir.join("respaldos");
        fs::create_dir_all(&library).unwrap();
        fs::create_dir_all(&backups).unwrap();
        fs::write(library.join("guia.pdf"), "x").unwrap();
        fs::write(backups.join("edumi-20260101.sqlite3"), "x").unwrap();
        fs::write(dir.join("registro.log"), "x").unwrap();
        let mut db = seeded();

        erase_all(&mut db, &dir).unwrap();

        assert_eq!(fs::read_dir(&library).unwrap().count(), 0);
        assert_eq!(fs::read_dir(&backups).unwrap().count(), 0);
        assert!(!dir.join("registro.log").exists());
        assert_eq!(count(&db, "courses"), 0);
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn removing_files_from_a_missing_folder_is_not_an_error() {
        let dir = std::env::temp_dir().join(format!("cos-missing-{}", uuid::Uuid::new_v4()));
        assert_eq!(remove_files_in(&dir).unwrap(), 0);
    }

    #[test]
    fn the_confirmation_phrase_is_exact() {
        assert_eq!(CONFIRMATION, "BORRAR TODO");
    }
}
