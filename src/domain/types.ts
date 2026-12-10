/** Tipos compartidos con el backend (espejo de los comandos de sesión en Rust). */

export interface Choice {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  prompt: string;
  options: Choice[];
  correctKey: string;
  explanation: string;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  points: number;
}

export interface TimerView {
  durationMs: number;
  remainingMs: number;
  running: boolean;
  snapshotAt: number;
  /** Sin límite: el tiempo cuenta hacia arriba. */
  stopwatch: boolean;
}

/** Vista de la docente (ventana "main"). */
export interface TeacherView {
  role: "teacher";
  name: string;
  kind: string;
  index: number;
  total: number;
  revealed: boolean;
  question: Question | null;
  questions: { id: string; prompt: string }[];
  teams: Team[];
  timer: TimerView;
  canUndo: boolean;
}

/** Vista del proyector: nunca trae la respuesta antes de revelarla. */
export interface PublicQuestion {
  prompt: string;
  options: Choice[];
  revealed: boolean;
  correctKey: string | null;
  explanation: string | null;
}

export interface PublicView {
  role: "public";
  name: string;
  kind: string;
  index: number;
  total: number;
  question: PublicQuestion | null;
  teams: Team[];
  timer: TimerView;
}

export interface GameSetup {
  name: string;
  kind: string;
  questions: Question[];
  teams: Team[];
  timerSecs: number;
}

export interface MonitorInfo {
  index: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  primary: boolean;
}

export type SessionCommand =
  | { action: "next" }
  | { action: "prev" }
  | { action: "goTo"; index: number }
  | { action: "toggleReveal" }
  | { action: "score"; team: string; delta: number }
  | { action: "undo" }
  | { action: "restart" }
  | { action: "timerStart" }
  | { action: "timerPause" }
  | { action: "timerAdd"; secs: number }
  | { action: "timerReset" };
