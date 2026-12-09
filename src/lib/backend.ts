import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

/** true cuando la app corre dentro de Tauri (escritorio). */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Llama a un comando del backend Rust.
 * En el navegador (solo desarrollo) usa un respaldo en memoria para poder revisar el diseño.
 */
export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    return invoke<T>(command, args);
  }
  if (import.meta.env.DEV) {
    const { mockInvoke } = await import("../dev/mockBackend");
    return mockInvoke(command, args) as Promise<T>;
  }
  throw new Error("Classroom OS necesita la aplicación de escritorio para funcionar.");
}

/** Etiqueta de la ventana actual: "main" (docente) o "projector". */
export function currentWindowLabel(): string {
  if (!isTauri()) return "main";
  const internals = (window as unknown as { __TAURI_INTERNALS__: { metadata?: { currentWindow?: { label: string } } } })
    .__TAURI_INTERNALS__;
  return internals.metadata?.currentWindow?.label ?? "main";
}

export const SESSION_EVENT = "session:update";

/** Escucha los cambios de la sesión de clase. Devuelve la función para dejar de escuchar. */
export async function onSessionUpdate(handler: (payload: unknown) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen(SESSION_EVENT, (event) => handler(event.payload));
}
