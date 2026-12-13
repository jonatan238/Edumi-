import { useEffect, useState } from "react";
import { isTauri } from "./backend";
import { db } from "./db";
import {
  isSecurityUpdate,
  remindAfterIso,
  REMIND_AFTER_KEY,
  SKIPPED_VERSION_KEY,
  shouldOffer,
  visibleNotes,
} from "../domain/actualizaciones";

export interface UpdateStatus {
  available: boolean;
  version?: string;
  notes?: string;
}

/** Oferta de actualización que se muestra a la docente. Nunca se instala sin su confirmación. */
export interface UpdateOffer {
  version: string;
  /** Novedades sin el marcador de seguridad. */
  notes: string;
  security: boolean;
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

/** Descarga e instala la versión encontrada. El instalador cierra la app y la vuelve a abrir. Solo se llama con confirmación. */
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

// Oferta actual: un almacén mínimo para que el aviso se muestre y se oculte sin pasar por props.
let offer: UpdateOffer | null = null;
const listeners = new Set<() => void>();

function setOffer(next: UpdateOffer | null): void {
  offer = next;
  listeners.forEach((listener) => listener());
}

/** Oferta vigente (null si no hay nada que ofrecer). */
export function useUpdateOffer(): UpdateOffer | null {
  const [, refresh] = useState(0);
  useEffect(() => {
    const listener = () => refresh((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return offer;
}

/**
 * Al abrir la app: solo busca. Si hay una versión nueva que la docente no omitió ni postergó,
 * la deja lista para ofrecerla. No instala nada. Nunca rechaza: sin conexión, la app abre igual.
 */
export async function updateOnLaunch(): Promise<void> {
  if (launchChecked || !isTauri()) return;
  launchChecked = true;
  try {
    const status = await withTimeout(checkForUpdate(), LAUNCH_CHECK_MS);
    if (!status.available || !status.version) return;
    const settings = await db.settings();
    const visible = shouldOffer({
      version: status.version,
      skippedVersion: settings[SKIPPED_VERSION_KEY],
      remindAfter: settings[REMIND_AFTER_KEY],
      now: Date.now(),
    });
    if (!visible) return;
    setOffer({
      version: status.version,
      notes: visibleNotes(status.notes),
      security: isSecurityUpdate(status.notes),
    });
  } catch {
    // Sin conexión o error de búsqueda: se abre la app igual.
  }
}

/** «Recordarme más tarde»: oculta el aviso y vuelve a ofrecerlo después (antes si es de seguridad). */
export async function postponeOffer(): Promise<void> {
  const current = offer;
  if (!current) return;
  await db.setSetting(REMIND_AFTER_KEY, remindAfterIso(Date.now(), current.security));
  setOffer(null);
}

/** «Omitir esta versión»: no vuelve a ofrecer esta versión. Una versión más nueva sí se ofrece. */
export async function skipOffer(): Promise<void> {
  const current = offer;
  if (!current) return;
  await db.setSetting(SKIPPED_VERSION_KEY, current.version);
  setOffer(null);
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
