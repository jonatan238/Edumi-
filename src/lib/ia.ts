import { call } from "./backend";

export type EstadoIA = {
  autorizado: boolean;
};

export type RespuestaIA = {
  texto: string;
  modelo: string;
  usados?: number | null;
  limite?: number | null;
};

export type UsoIA = {
  usados: number;
  limite: number;
};

/** Asistente IA: habla con el intermediario de Edumi. No hay claves en la app. */
export const ia = {
  status: () => call<EstadoIA>("ai_status"),
  setConsent: (autorizado: boolean) => call<void>("ai_set_consent", { autorizado }),
  generate: (texto: string, instruccion: string) => call<RespuestaIA>("ai_generate", { texto, instruccion, dia: diaLocal() }),
  usage: () => call<UsoIA>("ai_usage", { dia: diaLocal() }),
};

/** Día de hoy en la hora de esta PC (AAAA-MM-DD). El límite diario se reinicia a esa medianoche. */
export function diaLocal(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Mensaje guardado dentro de una conversación. Se guarda en la base de la PC. */
export type MensajeIA = {
  rol: "usuario" | "asistente";
  texto: string;
  instruccion?: string;
  modelo?: string;
  fecha: string;
};

export function leerMensajes(valor: unknown): MensajeIA[] {
  try {
    const datos = JSON.parse(String(valor ?? "[]"));
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}
