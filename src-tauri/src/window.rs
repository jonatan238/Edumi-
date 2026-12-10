//! Controles de la barra de Edumi (minimizar, pantalla completa, cerrar).
//! Son comandos propios de la app: no dependen de los permisos de capabilities
//! de la API de ventana, así que funcionan igual en la ventana docente.

use tauri::WebviewWindow;

fn err(e: tauri::Error) -> String {
    e.to_string()
}

#[tauri::command]
pub fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(err)
}

#[tauri::command]
pub fn window_is_fullscreen(window: WebviewWindow) -> Result<bool, String> {
    window.is_fullscreen().map_err(err)
}

#[tauri::command]
pub fn window_set_fullscreen(window: WebviewWindow, on: bool) -> Result<bool, String> {
    window.set_fullscreen(on).map_err(err)?;
    Ok(on)
}

/// Cierra la ventana. En la principal pasa por el evento CloseRequested (respaldo automático).
#[tauri::command]
pub fn window_close(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(err)
}
