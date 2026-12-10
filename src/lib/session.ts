import { useEffect, useState } from "react";
import { call, onSessionUpdate } from "./backend";
import type { GameSetup, MonitorInfo, PublicView, SessionCommand, TeacherView, TimerView } from "../domain/types";

export type SessionView = TeacherView | PublicView;

/** Estado de la sesión que llega del backend (y se actualiza con cada evento). */
export function useSessionView(): SessionView | null {
  const [view, setView] = useState<SessionView | null>(null);
  useEffect(() => {
    let alive = true;
    let unlisten: (() => void) | undefined;
    (async () => {
      const current = await call<SessionView | null>("session_view");
      if (alive) setView(current);
      unlisten = await onSessionUpdate((payload) => {
        if (alive) setView((payload as SessionView | null) ?? null);
      });
    })().catch(() => setView(null));
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);
  return view;
}

/** Milisegundos restantes, calculados desde la última foto del backend. */
export function useTimerMs(timer: TimerView | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  const running = timer?.running ?? false;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);
  if (!timer) return 0;
  const elapsed = timer.running ? now - timer.snapshotAt : 0;
  if (timer.stopwatch) return timer.remainingMs + Math.max(0, elapsed);
  return Math.max(0, timer.remainingMs - elapsed);
}

export function sendCommand(command: SessionCommand): Promise<void> {
  return call<void>("session_command", { command });
}

export function startSession(game: GameSetup): Promise<void> {
  return call<void>("session_start", { game });
}

export function endSession(): Promise<void> {
  return call<void>("session_end");
}

export function listMonitors(): Promise<MonitorInfo[]> {
  return call<MonitorInfo[]>("session_monitors");
}

export function openProjector(monitorIndex: number): Promise<void> {
  return call<void>("session_open_projector", { monitorIndex });
}

export function closeProjector(): Promise<void> {
  return call<void>("session_close_projector");
}
