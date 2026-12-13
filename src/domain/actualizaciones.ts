/**
 * Política de actualizaciones de Edumi (decisión de la auditoría).
 *
 * - Al abrir, Edumi busca versiones nuevas, pero nunca instala sin que la docente lo confirme.
 * - La oferta puede posponerse («Recordarme más tarde») u omitirse para esa versión («Omitir esta versión»).
 * - Una actualización de seguridad se marca con el prefijo «[Seguridad]» en las notas de la versión.
 *   Se destaca en el aviso y vuelve a ofrecerse antes que una actualización normal.
 */

/** Prefijo que la persona que publica pone al inicio de las notas para marcar una actualización de seguridad. */
export const SECURITY_MARKER = "[Seguridad]";

/** Preferencias guardadas en la base (tabla settings). */
export const SKIPPED_VERSION_KEY = "updateSkippedVersion";
export const REMIND_AFTER_KEY = "updateRemindAfter";

/** Cuánto se posterga una oferta. Las de seguridad vuelven antes para no quedar olvidadas. */
export const REMIND_LATER_MS = 24 * 60 * 60 * 1000;
export const REMIND_LATER_SECURITY_MS = 4 * 60 * 60 * 1000;

export function isSecurityUpdate(notes: string | undefined): boolean {
  return (notes ?? "").trimStart().toLowerCase().startsWith(SECURITY_MARKER.toLowerCase());
}

/** Notas sin el marcador de seguridad, listas para mostrar. */
export function visibleNotes(notes: string | undefined): string {
  const text = (notes ?? "").trim();
  return isSecurityUpdate(text) ? text.slice(SECURITY_MARKER.length).trim() : text;
}

export interface OfferState {
  version: string;
  notes?: string;
  /** Versión que la docente omitió. Solo se oculta esa versión. */
  skippedVersion?: string;
  /** Fecha ISO hasta la que la oferta se posterga. */
  remindAfter?: string;
  /** Momento actual en milisegundos (inyectado para poder probarlo). */
  now: number;
}

/** ¿Debe mostrarse el aviso de esta versión ahora? */
export function shouldOffer(state: OfferState): boolean {
  if (state.skippedVersion && state.skippedVersion === state.version) return false;
  if (state.remindAfter) {
    const until = Date.parse(state.remindAfter);
    if (!Number.isNaN(until) && state.now < until) return false;
  }
  return true;
}

/** Fecha ISO hasta la que se posterga la oferta, según sea de seguridad o no. */
export function remindAfterIso(now: number, security: boolean): string {
  return new Date(now + (security ? REMIND_LATER_SECURITY_MS : REMIND_LATER_MS)).toISOString();
}
