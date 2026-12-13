//! Respaldos de la base (sección 16.2): copias con VACUUM INTO en una carpeta propia de la app,
//! verificación de integridad, poda a la cantidad configurada y restauración con copia de seguridad previa.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use rusqlite::{backup::Backup, Connection, OpenFlags};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::db::{conn, err, Db};

/// Prefijo de los respaldos nuevos. Los respaldos de versiones anteriores usan `LEGACY_PREFIX` y siguen válidos.
const PREFIX: &str = "edumi-";
const LEGACY_PREFIX: &str = "classroom-os-";
const SUFFIX: &str = ".sqlite3";
const DEFAULT_KEEP: usize = 10;

#[derive(Serialize, Clone)]
pub struct BackupInfo {
    pub name: String,
    pub path: String,
    pub bytes: u64,
    pub modified_ms: u64,
}

pub fn backup_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(err)?.join("respaldos");
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

fn is_backup_name(name: &str) -> bool {
    (name.starts_with(PREFIX) || name.starts_with(LEGACY_PREFIX))
        && name.ends_with(SUFFIX)
        && !name.contains(['/', '\\'])
        && name.len() < 120
}

fn info_of(path: &Path) -> Option<BackupInfo> {
    let name = path.file_name()?.to_str()?.to_string();
    if !is_backup_name(&name) {
        return None;
    }
    let meta = fs::metadata(path).ok()?;
    let modified_ms = meta
        .modified()
        .ok()?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()?
        .as_millis() as u64;
    Some(BackupInfo { name, path: path.to_string_lossy().into(), bytes: meta.len(), modified_ms })
}

pub fn list(dir: &Path) -> Vec<BackupInfo> {
    let mut items: Vec<BackupInfo> = fs::read_dir(dir)
        .map(|entries| entries.flatten().filter_map(|e| info_of(&e.path())).collect())
        .unwrap_or_default();
    // Los nombres llevan la fecha: orden alfabético = orden cronológico.
    items.sort_by(|a, b| b.name.cmp(&a.name));
    items
}

/// Borra los respaldos más viejos hasta quedarse con `keep`.
pub fn prune(dir: &Path, keep: usize) -> Result<usize, String> {
    let items = list(dir);
    let mut removed = 0;
    for old in items.iter().skip(keep) {
        fs::remove_file(&old.path).map_err(err)?;
        removed += 1;
    }
    Ok(removed)
}

/// Verifica que un archivo de respaldo se pueda abrir y que la base esté íntegra.
pub fn verify(path: &Path) -> Result<(), String> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(err)?;
    let result: String = conn
        .query_row("PRAGMA integrity_check", [], |row| row.get(0))
        .map_err(|e| format!("El respaldo no se pudo leer: {e}"))?;
    if result != "ok" {
        return Err(format!("El respaldo tiene problemas de integridad: {result}"));
    }
    Ok(())
}

fn create_in(conn: &Connection, dir: &Path) -> Result<BackupInfo, String> {
    let stamp: String = conn
        .query_row("SELECT strftime('%Y%m%d-%H%M%f', 'now')", [], |row| row.get(0))
        .map_err(err)?;
    let name = format!("{PREFIX}{stamp}{SUFFIX}");
    let target = dir.join(&name);
    conn.execute("VACUUM INTO ?1", [target.to_string_lossy().as_ref()])
        .map_err(|e| format!("No se pudo crear el respaldo: {e}"))?;
    verify(&target)?;
    info_of(&target).ok_or_else(|| "No se pudo registrar el respaldo".to_string())
}

#[tauri::command]
pub fn backup_list(app: AppHandle) -> Result<Vec<BackupInfo>, String> {
    Ok(list(&backup_dir(&app)?))
}

#[tauri::command]
pub fn backup_folder(app: AppHandle) -> Result<String, String> {
    Ok(backup_dir(&app)?.to_string_lossy().into())
}

#[tauri::command]
pub fn backup_create(app: AppHandle, db: State<'_, Db>) -> Result<BackupInfo, String> {
    let dir = backup_dir(&app)?;
    let conn = conn(&db)?;
    let info = create_in(&conn, &dir)?;
    prune(&dir, keep_from_settings(&conn))?;
    Ok(info)
}

fn keep_from_settings(conn: &Connection) -> usize {
    conn.query_row("SELECT value FROM settings WHERE key = 'backupKeep'", [], |row| row.get::<_, String>(0))
        .ok()
        .and_then(|v| v.parse::<usize>().ok())
        .filter(|n| *n >= 1)
        .unwrap_or(DEFAULT_KEEP)
}

/// Versión de esquema que tiene un respaldo (0 si no tiene la tabla de migraciones).
fn schema_version_of(path: &Path) -> Result<i64, String> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(err)?;
    let has_table: i64 = conn
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'", [], |row| row.get(0))
        .map_err(err)?;
    if has_table == 0 {
        return Ok(0);
    }
    conn.query_row("SELECT COALESCE(MAX(version), 0) FROM schema_migrations", [], |row| row.get(0)).map_err(err)
}

/// Copia un respaldo sobre la base en uso y vuelve a aplicar las migraciones, para que quede en la
/// versión de esta app. Rechaza respaldos de una versión más nueva: no se pueden leer con seguridad.
pub fn restore_into(live: &mut Connection, source: &Path) -> Result<(), String> {
    verify(source)?;
    let version = schema_version_of(source)?;
    if version > crate::db::latest_version() {
        return Err("Este respaldo es de una versión más nueva de Edumi. Actualizá la app para restaurarlo.".into());
    }
    {
        let src = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(err)?;
        let backup = Backup::new(&src, live).map_err(err)?;
        backup.run_to_completion(64, Duration::from_millis(5), None).map_err(err)?;
    }
    crate::db::migrate(live)
}

/// Restaura un respaldo sobre la base en uso. Antes guarda una copia de la base actual.
#[tauri::command]
pub fn backup_restore(app: AppHandle, db: State<'_, Db>, name: String) -> Result<BackupInfo, String> {
    if !is_backup_name(&name) {
        return Err("Nombre de respaldo no válido".into());
    }
    let dir = backup_dir(&app)?;
    let source = dir.join(&name);
    if !source.is_file() {
        return Err("El respaldo ya no está en la carpeta".into());
    }
    let mut live = conn(&db)?;
    let safety = create_in(&live, &dir)?;
    restore_into(&mut live, &source)?;
    Ok(safety)
}

/// Respaldo automático al cerrar la ventana principal, si está activado (por defecto sí).
pub fn auto_backup_on_close(app: &AppHandle) {
    let Some(db) = app.try_state::<Db>() else { return };
    let enabled = {
        let Ok(conn) = conn(&db) else { return };
        conn.query_row("SELECT value FROM settings WHERE key = 'autoBackupOnClose'", [], |row| row.get::<_, String>(0))
            .map(|v| v == "1")
            .unwrap_or(true)
    };
    if !enabled {
        return;
    }
    let Ok(dir) = backup_dir(app) else { return };
    let Ok(conn) = conn(&db) else { return };
    if create_in(&conn, &dir).is_ok() {
        let _ = prune(&dir, keep_from_settings(&conn));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn restore_brings_back_data_and_keeps_schema() {
        let dir = std::env::temp_dir().join(format!("cos-restore-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let mut live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c1', 'Uno')", []).unwrap();
        let backup = create_in(&live, &dir).unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c2', 'Dos')", []).unwrap();
        restore_into(&mut live, &dir.join(&backup.name)).unwrap();
        let courses: i64 = live.query_row("SELECT COUNT(*) FROM courses", [], |r| r.get(0)).unwrap();
        assert_eq!(courses, 1);
        let version: i64 = live.query_row("SELECT MAX(version) FROM schema_migrations", [], |r| r.get(0)).unwrap();
        assert_eq!(version, crate::db::latest_version());
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn restore_refuses_backups_from_a_newer_version() {
        let dir = std::env::temp_dir().join(format!("cos-newer-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let mut live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        let backup = create_in(&live, &dir).unwrap();
        let path = dir.join(&backup.name);
        {
            let raw = Connection::open(&path).unwrap();
            raw.execute("INSERT INTO schema_migrations (version, name) VALUES (99, 'futura')", []).unwrap();
        }
        assert!(restore_into(&mut live, &path).unwrap_err().contains("más nueva"));
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn creates_verifies_prunes_and_names() {
        let dir = std::env::temp_dir().join(format!("cos-backups-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let conn = crate::db::open_memory().unwrap();
        let first = create_in(&conn, &dir).unwrap();
        assert!(first.name.starts_with(PREFIX));
        assert!(is_backup_name(&first.name));
        assert!(!is_backup_name("../secreto.sqlite3"));
        assert!(is_backup_name("classroom-os-20240101-000000000.sqlite3"));
        assert!(!is_backup_name("otro-20240101.sqlite3"));
        std::thread::sleep(Duration::from_millis(20));
        create_in(&conn, &dir).unwrap();
        create_in(&conn, &dir).unwrap();
        assert_eq!(list(&dir).len(), 3);
        assert_eq!(prune(&dir, 2).unwrap(), 1);
        assert_eq!(list(&dir).len(), 2);
        fs::remove_dir_all(&dir).ok();
    }
}

#[cfg(test)]
mod recovery_tests {
    use super::*;
    use rusqlite::params;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("cos-{tag}-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn courses(conn: &Connection) -> i64 {
        conn.query_row("SELECT COUNT(*) FROM courses", [], |r| r.get(0)).unwrap()
    }

    #[test]
    fn a_backup_taken_while_data_is_still_in_the_wal_contains_it() {
        let dir = temp_dir("wal");
        let live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c1', 'Recién cargado')", []).unwrap();
        let backup = create_in(&live, &dir).unwrap();
        let copy = Connection::open(dir.join(&backup.name)).unwrap();
        assert_eq!(courses(&copy), 1, "el respaldo incluye lo que aún estaba en el WAL");
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_corrupt_backup_is_rejected_and_the_live_database_is_untouched() {
        let dir = temp_dir("corrupt");
        let mut live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c1', 'Uno')", []).unwrap();
        let backup = create_in(&live, &dir).unwrap();
        let path = dir.join(&backup.name);
        fs::write(&path, b"esto no es una base de datos").unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c2', 'Dos')", []).unwrap();

        assert!(restore_into(&mut live, &path).is_err());
        assert_eq!(courses(&live), 2, "la base en uso no cambia si el respaldo está dañado");
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_truncated_backup_from_an_interrupted_copy_is_rejected() {
        let dir = temp_dir("truncated");
        let live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        for i in 0..200 {
            live.execute("INSERT INTO courses (id, name) VALUES (?1, ?2)", params![format!("c{i}"), "relleno ".repeat(50)]).unwrap();
        }
        let backup = create_in(&live, &dir).unwrap();
        let path = dir.join(&backup.name);
        let bytes = fs::read(&path).unwrap();
        fs::write(&path, &bytes[..bytes.len() / 2]).unwrap();
        assert!(verify(&path).is_err(), "un respaldo cortado no pasa la verificación");
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn restoring_brings_back_data_deleted_after_the_backup() {
        let dir = temp_dir("restore");
        let mut live = crate::db::open(&dir.join("viva.sqlite3")).unwrap();
        live.execute("INSERT INTO courses (id, name) VALUES ('c1', 'Importante')", []).unwrap();
        let backup = create_in(&live, &dir).unwrap();
        live.execute("DELETE FROM courses", []).unwrap();
        assert_eq!(courses(&live), 0);
        restore_into(&mut live, &dir.join(&backup.name)).unwrap();
        assert_eq!(courses(&live), 1, "la restauración recupera lo borrado");
        let check: String = live.query_row("PRAGMA integrity_check", [], |r| r.get(0)).unwrap();
        assert_eq!(check, "ok");
        fs::remove_dir_all(&dir).ok();
    }
}
