import { isTauri } from "./backend";

/** Estado de pantalla completa de la ventana actual (escritorio o navegador). */
export async function isFullscreen(): Promise<boolean> {
  if (isTauri()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    return getCurrentWindow().isFullscreen();
  }
  return document.fullscreenElement !== null;
}

/** Alterna pantalla completa: la ventana ocupa todo el monitor, sin bordes ni barra de título. */
export async function toggleFullscreen(): Promise<boolean> {
  const next = !(await isFullscreen());
  if (isTauri()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setFullscreen(next);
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
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().minimize();
}

/** Cierra la aplicación desde el botón de la barra. */
export async function closeWindow(): Promise<void> {
  if (!isTauri()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().close();
}
