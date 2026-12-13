//! Lectura y escritura de archivos de texto elegidos por la docente (CSV, JSON). Sección 14.
//! Límites: la lectura rechaza archivos grandes antes de cargarlos; la escritura solo crea o reemplaza el archivo elegido.

use std::fs;
use std::path::Path;

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
    read_limited(Path::new(&path))
}

#[tauri::command]
pub fn write_text_file(path: String, content: String) -> Result<(), String> {
    write_checked(Path::new(&path), &content)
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
pub fn import_file(app: tauri::AppHandle, source: String) -> Result<String, String> {
    use tauri::Manager;
    let src = Path::new(&source);
    if !src.is_file() {
        return Err("No se encontró el archivo elegido.".into());
    }
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("biblioteca");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let original = src.file_name().and_then(|n| n.to_str()).unwrap_or("archivo");
    let safe: String = original
        .chars()
        .map(|c| if c.is_alphanumeric() || "._- ()".contains(c) { c } else { '_' })
        .collect();
    let dest = dir.join(format!("{}-{}", uuid::Uuid::new_v4().simple(), safe));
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

/// Abre el archivo con el programa predeterminado de Windows. Solo si la ruta existe como archivo
/// y no es un programa o script (un recurso guardado en la base no puede ejecutar código).
#[tauri::command]
pub fn open_resource(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.is_file() {
        return Err("El archivo ya no está en esa ruta.".into());
    }
    if is_blocked_extension(p) {
        return Err("Por seguridad, Edumi no abre programas ni scripts. Abrilo desde el Explorador de Windows.".into());
    }
    std::process::Command::new("explorer")
        .arg(p)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("No se pudo abrir el archivo: {e}"))
}

/// Guarda bytes en una ruta elegida por el usuario (por ejemplo, un DOCX).
#[tauri::command]
pub fn write_binary_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    fs::write(&path, bytes).map_err(|e| format!("No se pudo guardar el archivo: {e}"))
}
