import { call, isTauri } from "./backend";

/** Envía un error al registro de la app (registro.log). Fuera de la app de escritorio solo muestra la consola. */
export function logError(level: string, message: string): void {
  if (!isTauri()) {
    console.error(`[${level}] ${message}`);
    return;
  }
  call<void>("log_write", { level, message }).catch(() => undefined);
}

function describe(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}${value.stack ? `\n${value.stack}` : ""}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Registra errores no capturados de la interfaz y promesas sin manejar. Llamar una sola vez al arrancar. */
export function installErrorLog(): void {
  window.addEventListener("error", (event) => {
    logError("ERROR", describe(event.error ?? event.message));
  });
  window.addEventListener("unhandledrejection", (event) => {
    logError("PROMESA", describe(event.reason));
  });
}
