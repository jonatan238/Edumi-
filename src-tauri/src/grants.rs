//! Permisos de archivo. Edumi solo lee, escribe o importa una ruta si la docente la eligió en un
//! diálogo nativo que abrió el propio backend. El frontend no puede declarar una ruta como elegida.
//!
//! Cada elección da un permiso de un solo uso: la lectura, escritura o importación lo consume.
//! Los programas y scripts nunca se abren (ver `files::open_resource`).

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::mpsc;
use std::sync::Mutex;

use tauri::{AppHandle, State};
use tauri_plugin_dialog::{DialogExt, FilePath};

#[derive(Default)]
pub struct FileGrants(pub Mutex<HashSet<PathBuf>>);

/// Forma canónica de una ruta para compararla. Si el archivo aún no existe (guardar), se normaliza la carpeta.
pub fn normalize(path: &Path) -> PathBuf {
    if let Ok(full) = path.canonicalize() {
        return full;
    }
    match (path.parent(), path.file_name()) {
        (Some(parent), Some(name)) if !parent.as_os_str().is_empty() => match parent.canonicalize() {
            Ok(dir) => dir.join(name),
            Err(_) => path.to_path_buf(),
        },
        _ => path.to_path_buf(),
    }
}

/// Registra una ruta elegida en un diálogo. Solo lo llaman los comandos de diálogo.
pub fn grant(grants: &FileGrants, path: &Path) -> Result<(), String> {
    let mut set = grants.0.lock().map_err(|_| "Permisos de archivo no disponibles".to_string())?;
    set.insert(normalize(path));
    Ok(())
}

/// Consume el permiso de una ruta. Sin permiso previo, la operación se rechaza.
pub fn consume(grants: &FileGrants, path: &Path) -> Result<(), String> {
    let mut set = grants.0.lock().map_err(|_| "Permisos de archivo no disponibles".to_string())?;
    if set.remove(&normalize(path)) {
        Ok(())
    } else {
        Err("Elegí el archivo con el diálogo de Edumi antes de usarlo.".into())
    }
}

async fn wait_for_choice(rx: mpsc::Receiver<Option<FilePath>>) -> Result<Option<PathBuf>, String> {
    let choice = tauri::async_runtime::spawn_blocking(move || rx.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| "El diálogo se cerró sin respuesta.".to_string())?;
    match choice {
        None => Ok(None),
        Some(file) => file.into_path().map(Some).map_err(|e| e.to_string()),
    }
}

/// Diálogo «Abrir» con filtro de extensiones. Devuelve la ruta elegida y le da permiso de lectura.
#[tauri::command]
pub async fn pick_open_file(
    app: AppHandle,
    grants: State<'_, FileGrants>,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    let (tx, rx) = mpsc::channel();
    let mut dialog = app.dialog().file().set_title("Elegí un archivo");
    if !extensions.is_empty() {
        let refs: Vec<&str> = extensions.iter().map(String::as_str).collect();
        dialog = dialog.add_filter("Archivos", &refs);
    }
    dialog.pick_file(move |choice| {
        let _ = tx.send(choice);
    });
    finish(rx, &grants).await
}

/// Diálogo «Abrir» sin filtro (Biblioteca). Devuelve la ruta elegida y le da permiso de importación o vínculo.
#[tauri::command]
pub async fn pick_any_file(app: AppHandle, grants: State<'_, FileGrants>) -> Result<Option<String>, String> {
    let (tx, rx) = mpsc::channel();
    app.dialog().file().set_title("Elegí un archivo").pick_file(move |choice| {
        let _ = tx.send(choice);
    });
    finish(rx, &grants).await
}

/// Diálogo «Guardar como». Devuelve la ruta elegida y le da permiso de escritura.
#[tauri::command]
pub async fn pick_save_file(
    app: AppHandle,
    grants: State<'_, FileGrants>,
    default_name: String,
    extension: String,
) -> Result<Option<String>, String> {
    let (tx, rx) = mpsc::channel();
    let dialog = app
        .dialog()
        .file()
        .set_title("Guardar archivo")
        .set_file_name(default_name)
        .add_filter(extension.to_uppercase(), &[extension.as_str()]);
    dialog.save_file(move |choice| {
        let _ = tx.send(choice);
    });
    finish(rx, &grants).await
}

async fn finish(rx: mpsc::Receiver<Option<FilePath>>, grants: &FileGrants) -> Result<Option<String>, String> {
    match wait_for_choice(rx).await? {
        None => Ok(None),
        Some(path) => {
            grant(grants, &path)?;
            Ok(Some(path.to_string_lossy().into_owned()))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_grant_is_used_once() {
        let dir = std::env::temp_dir().join(format!("cos-grant-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("clase.csv");
        std::fs::write(&file, "x").unwrap();
        let grants = FileGrants::default();
        assert!(consume(&grants, &file).is_err(), "sin elección no hay permiso");
        grant(&grants, &file).unwrap();
        assert!(consume(&grants, &file).is_ok());
        assert!(consume(&grants, &file).is_err(), "el permiso se gasta al usarlo");
        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_save_path_that_does_not_exist_yet_can_be_granted() {
        let dir = std::env::temp_dir().join(format!("cos-save-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let target = dir.join("nuevo.docx");
        let grants = FileGrants::default();
        grant(&grants, &target).unwrap();
        assert!(consume(&grants, &target).is_ok());
        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn other_paths_are_not_granted() {
        let dir = std::env::temp_dir().join(format!("cos-other-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let chosen = dir.join("a.csv");
        let other = dir.join("b.csv");
        std::fs::write(&chosen, "x").unwrap();
        std::fs::write(&other, "x").unwrap();
        let grants = FileGrants::default();
        grant(&grants, &chosen).unwrap();
        assert!(consume(&grants, &other).is_err());
        std::fs::remove_dir_all(&dir).ok();
    }
}
