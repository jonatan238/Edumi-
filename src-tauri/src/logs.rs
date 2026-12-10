//! Registro técnico de errores (capa 3). Escribe en `registro.log` dentro de la carpeta de datos.
//! Lo alimentan el frontend (errores no capturados) y el backend (pánicos).
//! Cuando el archivo supera 1 MB se guarda como `registro.anterior.log` y se empieza uno nuevo.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager};

const MAX_BYTES: u64 = 1024 * 1024;
const MAX_MESSAGE_CHARS: usize = 2000;

pub fn log_file(dir: &Path) -> PathBuf {
    dir.join("registro.log")
}

/// Agrega una línea al registro. Nunca falla: si no puede escribir, no hay a dónde avisar.
pub fn append(dir: &Path, level: &str, message: &str) {
    let _ = fs::create_dir_all(dir);
    let path = log_file(dir);
    if fs::metadata(&path).map(|m| m.len() > MAX_BYTES).unwrap_or(false) {
        let _ = fs::rename(&path, dir.join("registro.anterior.log"));
    }
    let seconds = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let clean: String = message.chars().take(MAX_MESSAGE_CHARS).collect::<String>().replace(['\n', '\r'], " | ");
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(file, "[{seconds}] {level}: {clean}");
    }
}

/// Lo que el frontend envía cuando algo falla sin que el usuario lo vea.
#[tauri::command]
pub fn log_write(app: AppHandle, level: String, message: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    append(&dir, &level.chars().take(20).collect::<String>(), &message);
    Ok(())
}

/// Ruta del registro, para abrirlo con el visor del sistema.
#[tauri::command]
pub fn log_path(app: AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = log_file(&dir);
    if !path.exists() {
        append(&dir, "INFO", "Registro creado");
    }
    Ok(path.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn appends_one_line_per_error_and_flattens_newlines() {
        let dir = std::env::temp_dir().join(format!("edumi-log-{}", uuid::Uuid::new_v4()));
        append(&dir, "ERROR", "primera\nlínea");
        append(&dir, "PANIC", "segunda");
        let text = fs::read_to_string(log_file(&dir)).unwrap();
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 2);
        assert!(lines[0].contains("ERROR: primera | línea"));
        assert!(lines[1].contains("PANIC: segunda"));
        let _ = fs::remove_dir_all(&dir);
    }
}
