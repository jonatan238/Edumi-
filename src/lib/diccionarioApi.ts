import { leerDefiniciones, leerTraducciones, type ResultadoIngles } from "../domain/diccionario";

/** en-es: palabra en inglés, definiciones y traducción al español. es-en: palabra en español, traducción al inglés. */
export type Direccion = "en-es" | "es-en";

export type ResultadoConsulta = {
  definicion: ResultadoIngles | null;
  traducciones: string[];
  /** Mensaje si una fuente falló (sin conexión, error del servidor). No aparece cuando la palabra simplemente no existe. */
  errorDefinicion?: string;
  errorTraduccion?: string;
};

const TIEMPO_MAXIMO_MS = 8000;

/** Pide un JSON con tiempo límite. Devuelve null si el servidor responde 404 (palabra no encontrada). */
async function pedirJson(url: string): Promise<unknown | null> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
  try {
    const res = await fetch(url, { signal: control.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`El servicio respondió ${res.status}.`);
    return await res.json();
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw new Error("Tardó demasiado en responder.");
    throw new Error("No hay conexión con el servicio.");
  } finally {
    clearTimeout(timer);
  }
}

/** Consulta las dos fuentes a la vez. Si una falla, la otra igual se muestra. */
export async function consultar(palabra: string, direccion: Direccion): Promise<ResultadoConsulta> {
  const p = encodeURIComponent(palabra);
  const pedirDefinicion = direccion === "en-es" ? pedirJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${p}`) : Promise.resolve(null);
  const par = direccion === "en-es" ? "en|es" : "es|en";
  const pedirTraduccion = pedirJson(`https://api.mymemory.translated.net/get?q=${p}&langpair=${par}`);

  const [def, trad] = await Promise.allSettled([pedirDefinicion, pedirTraduccion]);
  const resultado: ResultadoConsulta = { definicion: null, traducciones: [] };

  if (def.status === "fulfilled") resultado.definicion = leerDefiniciones(def.value);
  else resultado.errorDefinicion = def.reason instanceof Error ? def.reason.message : "Error al consultar.";

  if (trad.status === "fulfilled") resultado.traducciones = leerTraducciones(trad.value);
  else resultado.errorTraduccion = trad.reason instanceof Error ? trad.reason.message : "Error al consultar.";

  return resultado;
}
