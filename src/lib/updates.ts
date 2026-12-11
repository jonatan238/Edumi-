import { useEffect, useState } from "react";
import { isTauri } from "./backend";

export interface UpdateStatus {
  available: boolean;
  version?: string;
  notes?: string;
}

/** Busca una versión nueva en GitHub Releases (latest.json). Fuera de la app de escritorio no hace nada. */
export async function checkForUpdate(): Promise<UpdateStatus> {
  if (!isTauri()) throw new Error("Las actualizaciones solo funcionan en la aplicación de escritorio.");
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (!update) return { available: false };
  pending = update;
  return { available: true, version: update.version, notes: update.body ?? "" };
}

let pending: Awaited<ReturnType<typeof import("@tauri-apps/plugin-updater").check>> = null;

/** Descarga e instala la versión encontrada. El instalador cierra la app y la vuelve a abrir. */
export async function installPendingUpdate(): Promise<void> {
  if (!pending) throw new Error("Primero buscá actualizaciones.");
  await pending.downloadAndInstall();
}

/** Tiempo máximo de espera al buscar actualizaciones al abrir: sin conexión, la app abre igual. */
const LAUNCH_CHECK_MS = 6000;
let launchChecked = false;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Tiempo agotado buscando actualizaciones.")), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

/**
 * Al abrir la app: busca una versión nueva y, si la hay, la instala sola (la instalación reinicia Edumi).
 * Nunca rechaza: sin conexión o con error, la app abre normalmente y el botón de Configuración sigue disponible.
 */
export async function updateOnLaunch(onStatus: (text: string) => void): Promise<void> {
  if (launchChecked || !isTauri()) return;
  launchChecked = true;
  try {
    const status = await withTimeout(checkForUpdate(), LAUNCH_CHECK_MS);
    if (!status.available) return;
    onStatus(`Instalando la versión ${status.version}… Edumi se reinicia sola.`);
    await installPendingUpdate();
  } catch {
    // Sin conexión o instalación fallida: se abre la app igual.
  }
}

/** Versión instalada, leída de la propia app (no de un texto fijo). */
export async function appVersion(): Promise<string> {
  if (!isTauri()) return "de navegador";
  const { getVersion } = await import("@tauri-apps/api/app");
  return getVersion();
}

export function useAppVersion(): string {
  const [version, setVersion] = useState("…");
  useEffect(() => {
    appVersion().then(setVersion).catch(() => setVersion("desconocida"));
  }, []);
  return version;
}
