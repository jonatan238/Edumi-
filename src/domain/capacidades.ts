/**
 * Capacidades de Edumi por plan (Free / Premium).
 *
 * Estado actual: no hay pagos, licencias ni cuentas. Todas las capacidades son gratuitas, así que
 * `PLAN_MINIMO` marca `free` en todas. Cuando se decida qué es Premium, se cambia solo ese mapa.
 *
 * Regla: la interfaz consulta `tieneCapacidad` para ocultar o bloquear funciones. Cuando una función
 * Premium tenga acciones en Rust, el comando también debe verificar el plan; ocultar un botón no alcanza.
 */

export type Plan = "free" | "premium";

export const CAPACIDADES = [
  "juegos",
  "ruleta",
  "modo_clase",
  "proyector",
  "exportacion_pdf_docx",
  "respaldos",
  "biblioteca",
  "diccionario_en_linea",
  "asistente_ia",
  "actualizaciones",
] as const;

export type Capacidad = (typeof CAPACIDADES)[number];

/** Plan mínimo que habilita cada capacidad. Hoy todas son gratuitas (ver la nota de arriba). */
export const PLAN_MINIMO: Record<Capacidad, Plan> = {
  juegos: "free",
  ruleta: "free",
  modo_clase: "free",
  proyector: "free",
  exportacion_pdf_docx: "free",
  respaldos: "free",
  biblioteca: "free",
  diccionario_en_linea: "free",
  asistente_ia: "free",
  actualizaciones: "free",
};

/** Plan de esta instalación. Sin licencias todavía, es siempre `free`. */
export const PLAN_ACTUAL: Plan = "free";

const ORDEN: Record<Plan, number> = { free: 0, premium: 1 };

/** ¿El plan dado incluye la capacidad? Un plan desconocido no incluye nada. */
export function tieneCapacidad(plan: Plan, capacidad: Capacidad, mapa: Record<Capacidad, Plan> = PLAN_MINIMO): boolean {
  if (!(plan in ORDEN)) return false;
  return ORDEN[plan] >= ORDEN[mapa[capacidad]];
}
