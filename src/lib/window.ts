import { call, isTauri } from "./backend";

/** Estado de pantalla completa de la ventana actual (escritorio o navegador). */
export async function isFullscreen(): Promise<boolean> {
  if (isTauri()) return call<boolean>("window_is_fullscreen");
  return document.fullscreenElement !== null;
}

/** Alterna pantalla completa: la ventana ocupa todo el monitor, sin bordes ni barra de título. */
export async function toggleFullscreen(): Promise<boolean> {
  const next = !(await isFullscreen());
  if (isTauri()) {
    await call<boolean>("window_set_fullscreen", { on: next });
  } else if (next) {
    await document.documentElement.requestFullscreen().catch(() => undefined);
  } else {
    await document.exitFullscreen().catch(() => undefined);
  }
  return next;
}

/** Minimiza la ventana (botón de la barra). */
export async function minimizeWindow(): Promise<void> {
  if (!isTauri()) return;
  await call<void>("window_minimize");
}

/** Cierra la aplicación desde el botón de la barra. */
export async function closeWindow(): Promise<void> {
  if (!isTauri()) return;
  await call<void>("window_close");
}
