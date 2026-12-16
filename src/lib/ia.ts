import { call } from "./backend";

export type EstadoIA = {
  autorizado: boolean;
};

export type RespuestaIA = {
  texto: string;
  modelo: string;
};

/** Asistente IA: habla con el intermediario de Edumi. No hay claves en la app. */
export const ia = {
  status: () => call<EstadoIA>("ai_status"),
  setConsent: (autorizado: boolean) => call<void>("ai_set_consent", { autorizado }),
  generate: (texto: string, instruccion: string) => call<RespuestaIA>("ai_generate", { texto, instruccion }),
};
