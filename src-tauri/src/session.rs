//! Sesión de clase (sección 12.2).
//!
//! Única fuente de verdad del estado de una actividad en curso. Las dos ventanas son vistas:
//! - "main" (docente) recibe el estado completo, con respuestas correctas.
//! - "projector" (proyector) recibe solo la vista pública: sin `correctKey` ni explicación
//!   hasta que la docente revela la respuesta.
//! Deshacer aplica solo a puntuación y avance; el temporizador no entra en el historial.

use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size, State,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

use crate::db::err;

const MAIN: &str = "main";
const PROJECTOR: &str = "projector";
const UPDATE_EVENT: &str = "session:update";
const MAX_HISTORY: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Choice {
    pub key: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Question {
    pub id: String,
    pub prompt: String,
    pub options: Vec<Choice>,
    pub correct_key: String,
    #[serde(default)]
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Team {
    pub id: String,
    pub name: String,
    pub color: String,
    #[serde(default)]
    pub points: i64,
}

/// Lo que la pantalla de configuración envía al iniciar una sesión.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSetup {
    pub name: String,
    /// "trivia" o "temporizador".
    pub kind: String,
    #[serde(default)]
    pub questions: Vec<Question>,
    #[serde(default)]
    pub teams: Vec<Team>,
    #[serde(default)]
    pub timer_secs: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "action", rename_all = "camelCase")]
pub enum Command {
    Next,
    Prev,
    GoTo { index: usize },
    ToggleReveal,
    Score { team: String, delta: i64 },
    Undo,
    Restart,
    TimerStart,
    TimerPause,
    TimerAdd { secs: u64 },
    TimerReset,
}

#[derive(Debug, Clone)]
struct Board {
    index: usize,
    revealed: bool,
    teams: Vec<Team>,
}

#[derive(Debug, Clone)]
struct Timer {
    duration_ms: u64,
    remaining_ms: u64,
    started_at_ms: Option<u64>,
}

impl Timer {
    /// Sin límite de tiempo (duración 0): funciona como cronómetro que suma.
    fn is_stopwatch(&self) -> bool {
        self.duration_ms == 0
    }

    /// Cuenta regresiva con límite; cronómetro (suma) sin límite.
    fn remaining_at(&self, now: u64) -> u64 {
        let elapsed = self.started_at_ms.map_or(0, |started| now.saturating_sub(started));
        if self.is_stopwatch() {
            self.remaining_ms.saturating_add(elapsed)
        } else {
            self.remaining_ms.saturating_sub(elapsed)
        }
    }

    /// Congela el tiempo restante en el instante `now` (sin pausar).
    fn rebase(&mut self, now: u64) {
        self.remaining_ms = self.remaining_at(now);
        if self.started_at_ms.is_some() {
            self.started_at_ms = Some(now);
        }
    }
}

pub struct Session {
    name: String,
    kind: String,
    questions: Vec<Question>,
    board: Board,
    history: Vec<Board>,
    timer: Timer,
}

#[derive(Default)]
pub struct SessionState(pub Mutex<Option<Session>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub primary: bool,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

impl Session {
    fn new(setup: GameSetup) -> Result<Self, String> {
        if matches!(setup.kind.as_str(), "trivia" | "verdadero_falso" | "completar_espacios" | "detectar_errores") {
            if setup.questions.is_empty() {
                return Err("El juego no tiene preguntas".into());
            }
            if setup.teams.is_empty() {
                return Err("Elegí al menos un equipo".into());
            }
            for q in &setup.questions {
                if q.options.len() < 2 || q.options.len() > 4 {
                    return Err(format!("La pregunta «{}» necesita entre 2 y 4 opciones", q.prompt));
                }
                if !q.options.iter().any(|c| c.key == q.correct_key) {
                    return Err(format!("La pregunta «{}» no tiene una respuesta correcta marcada", q.prompt));
                }
            }
        }
        let duration_ms = setup.timer_secs.saturating_mul(1000);
        Ok(Session {
            name: setup.name,
            kind: setup.kind,
            questions: setup.questions,
            board: Board { index: 0, revealed: false, teams: setup.teams },
            history: Vec::new(),
            timer: Timer { duration_ms, remaining_ms: duration_ms, started_at_ms: None },
        })
    }

    fn checkpoint(&mut self) {
        self.history.push(self.board.clone());
        if self.history.len() > MAX_HISTORY {
            self.history.remove(0);
        }
    }

    fn apply(&mut self, command: Command, now: u64) -> Result<(), String> {
        let last = self.questions.len().saturating_sub(1);
        match command {
            Command::Next => {
                if self.board.index < last {
                    self.checkpoint();
                    self.board.index += 1;
                    self.board.revealed = false;
                }
            }
            Command::Prev => {
                if self.board.index > 0 {
                    self.checkpoint();
                    self.board.index -= 1;
                    self.board.revealed = false;
                }
            }
            Command::GoTo { index } => {
                if index <= last && index != self.board.index {
                    self.checkpoint();
                    self.board.index = index;
                    self.board.revealed = false;
                }
            }
            Command::ToggleReveal => {
                self.checkpoint();
                self.board.revealed = !self.board.revealed;
            }
            Command::Score { team, delta } => {
                if !self.board.teams.iter().any(|t| t.id == team) {
                    return Err("Ese equipo no está en la partida".into());
                }
                self.checkpoint();
                if let Some(t) = self.board.teams.iter_mut().find(|t| t.id == team) {
                    t.points += delta;
                }
            }
            Command::Undo => {
                let previous = self
                    .history
                    .pop()
                    .ok_or_else(|| "No hay nada para deshacer".to_string())?;
                self.board = previous;
            }
            Command::Restart => {
                self.checkpoint();
                self.board.index = 0;
                self.board.revealed = false;
                for t in self.board.teams.iter_mut() {
                    t.points = 0;
                }
            }
            Command::TimerStart => {
                if self.timer.started_at_ms.is_none() && (self.timer.is_stopwatch() || self.timer.remaining_ms > 0) {
                    self.timer.started_at_ms = Some(now);
                }
            }
            Command::TimerPause => {
                if self.timer.started_at_ms.is_some() {
                    self.timer.rebase(now);
                    self.timer.started_at_ms = None;
                }
            }
            Command::TimerAdd { secs } => {
                self.timer.rebase(now);
                self.timer.remaining_ms = self.timer.remaining_ms.saturating_add(secs.saturating_mul(1000));
            }
            Command::TimerReset => {
                self.timer.started_at_ms = None;
                self.timer.remaining_ms = self.timer.duration_ms;
            }
        }
        Ok(())
    }
}

fn timer_json(timer: &Timer, now: u64) -> Value {
    json!({
        "durationMs": timer.duration_ms,
        "remainingMs": timer.remaining_at(now),
        "running": timer.started_at_ms.is_some(),
        "snapshotAt": now,
        "stopwatch": timer.is_stopwatch(),
    })
}

/// Vista completa para la pantalla de la docente.
fn teacher_view(s: &Session, now: u64) -> Value {
    json!({
        "role": "teacher",
        "name": s.name,
        "kind": s.kind,
        "index": s.board.index,
        "total": s.questions.len(),
        "revealed": s.board.revealed,
        "question": s.questions.get(s.board.index),
        "questions": s.questions.iter().map(|q| json!({ "id": q.id, "prompt": q.prompt })).collect::<Vec<_>>(),
        "teams": s.board.teams,
        "timer": timer_json(&s.timer, now),
        "canUndo": !s.history.is_empty(),
    })
}

/// Vista pública para el proyector: nunca incluye la clave correcta ni la explicación
/// mientras la respuesta no esté revelada.
fn public_view(s: &Session, now: u64) -> Value {
    let question = s.questions.get(s.board.index).map(|q| {
        let revealed = s.board.revealed;
        json!({
            "prompt": q.prompt,
            "options": q.options,
            "revealed": revealed,
            "correctKey": if revealed { Value::from(q.correct_key.clone()) } else { Value::Null },
            "explanation": if revealed { Value::from(q.explanation.clone()) } else { Value::Null },
        })
    });
    json!({
        "role": "public",
        "name": s.name,
        "kind": s.kind,
        "index": s.board.index,
        "total": s.questions.len(),
        "question": question,
        "teams": s.board.teams,
        "timer": timer_json(&s.timer, now),
    })
}

/// Envía a cada ventana lo que le corresponde.
pub fn emit_views(app: &AppHandle) {
    let state = app.state::<SessionState>();
    let now = now_ms();
    let (teacher, public) = match state.0.lock() {
        Ok(guard) => match guard.as_ref() {
            Some(s) => (teacher_view(s, now), public_view(s, now)),
            None => (Value::Null, Value::Null),
        },
        Err(_) => return,
    };
    let _ = app.emit_to(MAIN, UPDATE_EVENT, teacher);
    if app.get_webview_window(PROJECTOR).is_some() {
        let _ = app.emit_to(PROJECTOR, UPDATE_EVENT, public);
    }
}

#[tauri::command]
pub fn session_monitors(app: AppHandle) -> Result<Vec<MonitorInfo>, String> {
    let main = app
        .get_webview_window(MAIN)
        .ok_or_else(|| "No se encontró la ventana principal".to_string())?;
    let monitors = main.available_monitors().map_err(err)?;
    let primary = main.primary_monitor().map_err(err)?.map(|m| *m.position());
    Ok(monitors
        .iter()
        .enumerate()
        .map(|(i, m)| MonitorInfo {
            index: i,
            name: m.name().cloned().unwrap_or_else(|| format!("Monitor {}", i + 1)),
            x: m.position().x,
            y: m.position().y,
            width: m.size().width,
            height: m.size().height,
            primary: Some(*m.position()) == primary,
        })
        .collect())
}

#[tauri::command]
pub async fn session_open_projector(app: AppHandle, monitor_index: usize) -> Result<(), String> {
    let main = app
        .get_webview_window(MAIN)
        .ok_or_else(|| "No se encontró la ventana principal".to_string())?;
    let monitors = main.available_monitors().map_err(err)?;
    let target = monitors
        .get(monitor_index)
        .or_else(|| monitors.first())
        .ok_or_else(|| "No hay monitores disponibles".to_string())?;
    let pos = *target.position();
    let size = *target.size();

    let window = match app.get_webview_window(PROJECTOR) {
        Some(existing) => existing,
        None => WebviewWindowBuilder::new(&app, PROJECTOR, WebviewUrl::App("index.html".into()))
            .title("Edumi · Proyector")
            .decorations(false)
            // Color de la app: si la página tardara en cargar, no se ve una pantalla blanca.
            .background_color(tauri::window::Color(248, 250, 252, 255))
            .inner_size(1280.0, 720.0)
            .build()
            .map_err(err)?,
    };
    // Primero salir de pantalla completa para poder moverla a otro monitor.
    window.set_fullscreen(false).map_err(err)?;
    window
        .set_position(Position::Physical(PhysicalPosition::new(pos.x, pos.y)))
        .map_err(err)?;
    window
        .set_size(Size::Physical(PhysicalSize::new(size.width, size.height)))
        .map_err(err)?;
    window.set_fullscreen(true).map_err(err)?;
    let _ = window.show();
    emit_views(&app);
    Ok(())
}

#[tauri::command]
pub async fn session_close_projector(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(PROJECTOR) {
        window.close().map_err(err)?;
    }
    emit_views(&app);
    Ok(())
}

#[tauri::command]
pub fn session_start(app: AppHandle, state: State<'_, SessionState>, game: GameSetup) -> Result<(), String> {
    let session = Session::new(game)?;
    {
        let mut guard = state.0.lock().map_err(|_| "La sesión no está disponible".to_string())?;
        *guard = Some(session);
    }
    emit_views(&app);
    Ok(())
}

#[tauri::command]
pub fn session_command(app: AppHandle, state: State<'_, SessionState>, command: Command) -> Result<(), String> {
    {
        let mut guard = state.0.lock().map_err(|_| "La sesión no está disponible".to_string())?;
        let session = guard.as_mut().ok_or_else(|| "No hay una sesión en curso".to_string())?;
        session.apply(command, now_ms())?;
    }
    emit_views(&app);
    Ok(())
}

/// Estado actual para la ventana que lo pide. Se usa al abrir o recargar una ventana.
#[tauri::command]
pub fn session_view(window: WebviewWindow, state: State<'_, SessionState>) -> Result<Value, String> {
    let label = window.label();
    if label != MAIN && label != PROJECTOR {
        return Err("Esta ventana no puede leer la sesión".into());
    }
    let guard = state.0.lock().map_err(|_| "La sesión no está disponible".to_string())?;
    let now = now_ms();
    Ok(match guard.as_ref() {
        None => Value::Null,
        Some(s) if label == PROJECTOR => public_view(s, now),
        Some(s) => teacher_view(s, now),
    })
}

#[tauri::command]
pub fn session_end(app: AppHandle, state: State<'_, SessionState>) -> Result<(), String> {
    {
        let mut guard = state.0.lock().map_err(|_| "La sesión no está disponible".to_string())?;
        *guard = None;
    }
    if let Some(window) = app.get_webview_window(PROJECTOR) {
        window.close().map_err(err)?;
    }
    emit_views(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn team(id: &str) -> Team {
        Team { id: id.into(), name: format!("Equipo {id}"), color: "#3B82F6".into(), points: 0 }
    }

    fn question(n: usize) -> Question {
        Question {
            id: format!("q{n}"),
            prompt: format!("Pregunta {n}"),
            options: vec![
                Choice { key: "A".into(), text: "uno".into() },
                Choice { key: "B".into(), text: "dos".into() },
            ],
            correct_key: "B".into(),
            explanation: "Porque sí".into(),
        }
    }

    fn sample() -> Session {
        Session::new(GameSetup {
            name: "Trivia de prueba".into(),
            kind: "trivia".into(),
            questions: (1..=3).map(question).collect(),
            teams: vec![team("rojo"), team("azul")],
            timer_secs: 60,
        })
        .unwrap()
    }

    #[test]
    fn public_view_hides_answer_until_revealed() {
        let mut s = sample();
        let before = public_view(&s, 0);
        assert!(before["question"]["correctKey"].is_null());
        assert!(before["question"]["explanation"].is_null());
        assert!(!before.to_string().contains("Porque sí"));

        s.apply(Command::ToggleReveal, 0).unwrap();
        let after = public_view(&s, 0);
        assert_eq!(after["question"]["correctKey"], Value::from("B"));
    }

    #[test]
    fn teacher_view_never_goes_to_projector_shape() {
        let s = sample();
        assert!(teacher_view(&s, 0)["question"]["correctKey"].is_string());
        assert!(public_view(&s, 0).get("questions").is_none());
    }

    #[test]
    fn score_and_undo_restore_previous_points() {
        let mut s = sample();
        s.apply(Command::Score { team: "rojo".into(), delta: 100 }, 0).unwrap();
        s.apply(Command::Score { team: "rojo".into(), delta: 50 }, 0).unwrap();
        assert_eq!(s.board.teams[0].points, 150);
        s.apply(Command::Undo, 0).unwrap();
        assert_eq!(s.board.teams[0].points, 100);
        s.apply(Command::Undo, 0).unwrap();
        assert_eq!(s.board.teams[0].points, 0);
        assert!(s.apply(Command::Undo, 0).is_err());
    }

    #[test]
    fn navigation_resets_reveal_and_is_undoable() {
        let mut s = sample();
        s.apply(Command::ToggleReveal, 0).unwrap();
        s.apply(Command::Next, 0).unwrap();
        assert_eq!(s.board.index, 1);
        assert!(!s.board.revealed);
        s.apply(Command::Undo, 0).unwrap();
        assert_eq!(s.board.index, 0);
    }

    #[test]
    fn stopwatch_starts_without_time_limit_and_counts_up() {
        let mut s = sample();
        s.apply(Command::TimerReset, 0).unwrap();
        s.timer.duration_ms = 0;
        s.timer.remaining_ms = 0;
        s.apply(Command::TimerStart, 1_000).unwrap();
        assert!(s.timer.started_at_ms.is_some());
        assert_eq!(s.timer.remaining_at(4_000), 3_000);
        s.apply(Command::TimerPause, 4_000).unwrap();
        assert_eq!(s.timer.remaining_at(9_000), 3_000);
    }

    #[test]
    fn timer_pause_keeps_remaining_time() {
        let mut s = sample();
        s.apply(Command::TimerStart, 1_000).unwrap();
        s.apply(Command::TimerPause, 11_000).unwrap();
        assert_eq!(s.timer.remaining_at(99_000), 50_000);
    }

    #[test]
    fn rejects_question_without_correct_answer() {
        let mut q = question(1);
        q.correct_key = "Z".into();
        let result = Session::new(GameSetup {
            name: "x".into(),
            kind: "trivia".into(),
            questions: vec![q],
            teams: vec![team("rojo")],
            timer_secs: 0,
        });
        assert!(result.is_err());
    }
}
