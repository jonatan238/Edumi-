//! Lectura y escritura de archivos de texto elegidos por la docente (CSV, JSON). Sección 14.
//! Límites: la lectura rechaza archivos grandes antes de cargarlos; la escritura solo crea o reemplaza el archivo elegido.

use std::fs;
use std::path::Path;

use rusqlite::Connection;
use tauri::{AppHandle, Manager, State};

use crate::db::{conn, Db};
use crate::grants::{self, FileGrants};
use crate::logs;

/// Lee un texto elegido en un diálogo nativo (permiso de un solo uso).
#[tauri::command]
pub fn read_text_file(grants: State<'_, FileGrants>, path: String) -> Result<String, String> {
    read_granted(&grants, Path::new(&path))
}

pub fn read_granted(grants: &FileGrants, path: &Path) -> Result<String, String> {
    grants::consume(grants, path)?;
    read_limited(path)
}

/// Guarda un texto en la ruta que la docente eligió al guardar (permiso de un solo uso).
#[tauri::command]
pub fn write_text_file(grants: State<'_, FileGrants>, path: String, content: String) -> Result<(), String> {
    write_granted(&grants, Path::new(&path), &content)
}

pub fn write_granted(grants: &FileGrants, path: &Path, content: &str) -> Result<(), String> {
    grants::consume(grants, path)?;
    write_checked(path, content)
}

pub const MAX_READ_BYTES: u64 = 1024 * 1024;
pub const MAX_WRITE_BYTES: usize = 10 * 1024 * 1024;

pub fn read_limited(path: &Path) -> Result<String, String> {
    let meta = fs::metadata(path).map_err(|_| "No se encontró el archivo elegido.".to_string())?;
    if !meta.is_file() {
        return Err("La ruta elegida no es un archivo.".into());
    }
    if meta.len() > MAX_READ_BYTES {
        return Err("El archivo supera 1 MB. Dividilo en partes más chicas.".into());
    }
    fs::read_to_string(path).map_err(|_| "No se pudo leer el archivo como texto UTF-8.".to_string())
}

pub fn write_checked(path: &Path, content: &str) -> Result<(), String> {
    if content.len() > MAX_WRITE_BYTES {
        return Err("El contenido a guardar es demasiado grande.".into());
    }
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() && !parent.is_dir() {
            return Err("La carpeta de destino no existe.".into());
        }
    }
    fs::write(path, content).map_err(|e| format!("No se pudo guardar el archivo: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn open_is_limited_to_registered_resources() {
        let db = crate::db::open_memory().unwrap();
        let dir = std::env::temp_dir().join(format!("cos-open-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let listed = dir.join("guia.pdf");
        let unlisted = dir.join("otro.pdf");
        fs::write(&listed, "x").unwrap();
        fs::write(&unlisted, "x").unwrap();
        db.execute(
            "INSERT INTO resources (id, name, path, modality) VALUES ('r1', 'Guía', ?1, 'externa')",
            [listed.to_string_lossy().as_ref()],
        )
        .unwrap();
        assert!(resource_is_registered(&db, &listed).unwrap());
        assert!(!resource_is_registered(&db, &unlisted).unwrap());
        db.execute("UPDATE resources SET deleted_at = '2026-01-01T00:00:00Z' WHERE id = 'r1'", []).unwrap();
        assert!(!resource_is_registered(&db, &listed).unwrap(), "un recurso en la papelera no se abre");
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn reads_and_writes_need_a_grant_from_the_dialog() {
        let dir = std::env::temp_dir().join(format!("cos-io-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("clase.csv");
        fs::write(&file, "nombre\nAna").unwrap();
        let grants = grants::FileGrants::default();

        assert!(read_granted(&grants, &file).is_err(), "sin elección no se lee");
        grants::grant(&grants, &file).unwrap();
        assert_eq!(read_granted(&grants, &file).unwrap(), "nombre\nAna");
        assert!(read_granted(&grants, &file).is_err(), "el permiso se gasta");

        let out = dir.join("salida.csv");
        assert!(write_granted(&grants, &out, "x").is_err());
        assert!(!out.exists(), "sin permiso no se crea nada");
        grants::grant(&grants, &out).unwrap();
        write_granted(&grants, &out, "a,b").unwrap();
        assert_eq!(fs::read_to_string(&out).unwrap(), "a,b");

        let bin = dir.join("doc.docx");
        assert!(write_bytes_granted(&grants, &bin, &[1, 2]).is_err());
        grants::grant(&grants, &bin).unwrap();
        write_bytes_granted(&grants, &bin, &[1, 2, 3]).unwrap();
        assert_eq!(fs::read(&bin).unwrap(), vec![1, 2, 3]);
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn import_copies_only_granted_files_into_the_library() {
        let dir = std::env::temp_dir().join(format!("cos-import-{}", uuid::Uuid::new_v4()));
        let library = dir.join("biblioteca");
        fs::create_dir_all(&dir).unwrap();
        let src = dir.join("guía de clase (1).pdf");
        fs::write(&src, "pdf").unwrap();
        let grants = grants::FileGrants::default();

        assert!(import_granted(&grants, &src, &library).is_err());
        assert!(!library.exists() || fs::read_dir(&library).unwrap().count() == 0, "sin permiso no copia");

        grants::grant(&grants, &src).unwrap();
        let copied = import_granted(&grants, &src, &library).unwrap();
        assert!(copied.starts_with(&library.to_string_lossy().to_string()));
        assert!(copied.ends_with("guía de clase (1).pdf") || copied.ends_with("gu_a de clase (1).pdf"));
        assert_eq!(fs::read_to_string(&copied).unwrap(), "pdf");
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn blocks_programs_and_scripts_but_not_documents() {
        assert!(is_blocked_extension(Path::new("C:/x/instalar.EXE")));
        assert!(is_blocked_extension(Path::new("tarea.ps1")));
        assert!(is_blocked_extension(Path::new("atajo.lnk")));
        assert!(!is_blocked_extension(Path::new("clase.pdf")));
        assert!(!is_blocked_extension(Path::new("sin_extension")));
    }

    #[test]
    fn rejects_missing_and_oversized_reads() {
        let dir = std::env::temp_dir().join(format!("cos-files-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        assert!(read_limited(&dir.join("no-existe.csv")).is_err());
        let big = dir.join("grande.csv");
        fs::write(&big, vec![b'a'; (MAX_READ_BYTES + 1) as usize]).unwrap();
        assert!(read_limited(&big).unwrap_err().contains("1 MB"));
        let ok = dir.join("ok.csv");
        write_checked(&ok, "tipo,texto\npalabra,hola").unwrap();
        assert_eq!(read_limited(&ok).unwrap(), "tipo,texto\npalabra,hola");
        fs::remove_dir_all(&dir).ok();
    }
}

/// Copia un archivo a la carpeta administrada de la Biblioteca (sección 7.1, modalidad administrado).
/// El nombre guardado lleva un identificador para que no se pisen archivos con el mismo nombre.
#[tauri::command]
pub fn import_file(app: AppHandle, grants: State<'_, FileGrants>, source: String) -> Result<String, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("biblioteca");
    import_granted(&grants, Path::new(&source), &dir)
}

/// Copia un archivo elegido a la carpeta de la Biblioteca. Sin permiso, no copia nada.
pub fn import_granted(grants: &FileGrants, src: &Path, library_dir: &Path) -> Result<String, String> {
    grants::consume(grants, src)?;
    if !src.is_file() {
        return Err("No se encontró el archivo elegido.".into());
    }
    fs::create_dir_all(library_dir).map_err(|e| e.to_string())?;
    let original = src.file_name().and_then(|n| n.to_str()).unwrap_or("archivo");
    let safe: String = original
        .chars()
        .map(|c| if c.is_alphanumeric() || "._- ()".contains(c) { c } else { '_' })
        .collect();
    let dest = library_dir.join(format!("{}-{}", uuid::Uuid::new_v4().simple(), safe));
    fs::copy(src, &dest).map_err(|e| format!("No se pudo copiar el archivo: {e}"))?;
    Ok(dest.to_string_lossy().into())
}

/// Extensiones que se ejecutan en vez de abrirse como documento. Nunca se abren desde Edumi.
const BLOCKED_EXTENSIONS: &[&str] = &[
    "exe", "bat", "cmd", "com", "scr", "pif", "ps1", "vbs", "vbe", "js", "jse", "wsf", "wsh",
    "msi", "msp", "reg", "lnk", "hta", "cpl", "jar", "dll",
];

pub fn is_blocked_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| BLOCKED_EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

/// ¿La ruta es un recurso de la Biblioteca (no borrado) o el registro de errores? Solo esas se abren.
pub fn may_open(app: &AppHandle, db: &Connection, path: &Path) -> Result<bool, String> {
    if let Ok(dir) = app.path().app_data_dir() {
        if grants::normalize(&logs::log_file(&dir)) == grants::normalize(path) {
            return Ok(true);
        }
    }
    resource_is_registered(db, path)
}

pub fn resource_is_registered(db: &Connection, path: &Path) -> Result<bool, String> {
    let wanted = grants::normalize(path);
    let mut stmt = db
        .prepare("SELECT path FROM resources WHERE deleted_at IS NULL AND path IS NOT NULL AND path <> ''")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    for stored in rows.flatten() {
        if grants::normalize(Path::new(&stored)) == wanted {
            return Ok(true);
        }
    }
    Ok(false)
}

/// Abre el archivo con el programa predeterminado de Windows. Solo si es un recurso de la Biblioteca
/// o el registro de errores, existe como archivo y no es un programa o script.
#[tauri::command]
pub fn open_resource(app: AppHandle, db: State<'_, Db>, path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.is_file() {
        return Err("El archivo ya no está en esa ruta.".into());
    }
    if is_blocked_extension(p) {
        return Err("Por seguridad, Edumi no abre programas ni scripts. Abrilo desde el Explorador de Windows.".into());
    }
    let guard = conn(&db)?;
    let allowed = may_open(&app, &guard, p)?;
    if !allowed {
        return Err("Edumi solo abre archivos de la Biblioteca o el registro de errores.".into());
    }
    std::process::Command::new("explorer")
        .arg(p)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("No se pudo abrir el archivo: {e}"))
}

/// Guarda bytes en la ruta que la docente eligió al guardar (por ejemplo, un DOCX). Permiso de un solo uso.
#[tauri::command]
pub fn write_binary_file(grants: State<'_, FileGrants>, path: String, bytes: Vec<u8>) -> Result<(), String> {
    write_bytes_granted(&grants, Path::new(&path), &bytes)
}

pub fn write_bytes_granted(grants: &FileGrants, path: &Path, bytes: &[u8]) -> Result<(), String> {
    grants::consume(grants, path)?;
    fs::write(path, bytes).map_err(|e| format!("No se pudo guardar el archivo: {e}"))
}
