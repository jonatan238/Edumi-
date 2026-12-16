mod ai;
mod backups;
mod commands;
mod db;
mod erase;
mod files;
mod grants;
mod logs;
mod schema;
mod session;
mod window;

use std::sync::Mutex;

use tauri::{Manager, WindowEvent};

/// Nombre de la cuenta de Windows con la que se abrió la sesión (vacío si no se puede leer).
#[tauri::command]
fn windows_user_name() -> String {
    std::env::var("USERNAME").unwrap_or_default()
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            // Pánicos del backend quedan en registro.log antes de cerrar la app.
            let log_dir = dir.clone();
            std::panic::set_hook(Box::new(move |info| logs::append(&log_dir, "PANIC", &info.to_string())));
            let conn = db::open(&dir.join("classroom-os.sqlite3"))?;
            app.manage(db::Db::new(conn));
            app.manage(session::SessionState(Mutex::new(None)));
            app.manage(grants::FileGrants::default());
            app.manage(ai::EstadoIA::default());
            Ok(())
        })
        .on_window_event(|window, event| {
            // Si se cierra el proyector a mano, la docente ve el cambio al instante.
            if let WindowEvent::Destroyed = event {
                if window.label() == "projector" {
                    session::emit_views(window.app_handle());
                }
            }
            // Respaldo automático al cerrar la ventana principal (sección 16.2).
            if let WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" {
                    backups::auto_backup_on_close(window.app_handle());
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::db_list,
            commands::db_create,
            commands::db_update,
            commands::db_trash,
            commands::db_restore,
            commands::db_purge,
            commands::db_links_list,
            commands::db_set_links,
            commands::settings_all,
            commands::settings_set,
            commands::path_exists,
            files::read_text_file,
            files::write_text_file,
            files::import_file,
            files::open_resource,
            files::write_binary_file,
            grants::pick_open_file,
            grants::pick_any_file,
            grants::pick_save_file,
            erase::erase_all_data,
            logs::log_write,
            logs::log_path,
            backups::backup_list,
            backups::backup_folder,
            backups::backup_create,
            backups::backup_restore,
            session::session_monitors,
            session::session_open_projector,
            session::session_close_projector,
            session::session_start,
            session::session_command,
            session::session_view,
            session::session_end,
            window::window_minimize,
            window::window_is_fullscreen,
            window::window_set_fullscreen,
            window::window_close,
            windows_user_name,
            ai::ai_status,
            ai::ai_set_key,
            ai::ai_clear_key,
            ai::ai_set_consent,
            ai::ai_generate,
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar Edumi");
}
