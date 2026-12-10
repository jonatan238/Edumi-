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
