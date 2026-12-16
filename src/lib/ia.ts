import { call } from "./backend";

export type EstadoProveedor = {
  id: string;
  nombre: string;
  tieneClave: boolean;
  autorizado: boolean;
};

export type RespuestaIA = {
  texto: string;
  proveedor: string;
};

/** Llamadas al Asistente IA. Las claves nunca vuelven al frontend: solo se envían para guardarlas. */
export const ia = {
  status: () => call<EstadoProveedor[]>("ai_status"),
  setKey: (id: string, clave: string) => call<void>("ai_set_key", { id, clave }),
  clearKey: (id: string) => call<void>("ai_clear_key", { id }),
  setConsent: (id: string, autorizado: boolean) => call<void>("ai_set_consent", { id, autorizado }),
  generate: (texto: string, instruccion: string) => call<RespuestaIA>("ai_generate", { texto, instruccion }),
};
