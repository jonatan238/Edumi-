/** Fuentes externas para consultar una palabra. Las URLs se verificaron con palabras de prueba (house, casa). */
export type GrupoFuente = "oficial" | "referencia" | "traduccion";

export type FuenteDiccionario = {
  id: string;
  nombre: string;
  descripcion: string;
  grupo: GrupoFuente;
  url: string;
};

/** Quita espacios sobrantes y colapsa los internos. Devuelve "" si no hay nada que buscar. */
export function limpiarPalabra(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/** Las palabras compuestas van con guion en algunos sitios (ice-cream) y con %20 en otros. */
function conGuiones(palabra: string): string {
  return encodeURIComponent(palabra.toLowerCase().replace(/ /g, "-"));
}

function conEspacios(palabra: string): string {
  return encodeURIComponent(palabra);
}

/** Lista de fuentes para una palabra. Vacía si la palabra está vacía. */
export function fuentesPara(raw: string): FuenteDiccionario[] {
  const palabra = limpiarPalabra(raw);
  if (!palabra) return [];
  return [
    {
      id: "rae",
      nombre: "Diccionario de la lengua española (RAE)",
      descripcion: "Definición oficial en español.",
      grupo: "oficial",
      url: `https://dle.rae.es/${conEspacios(palabra)}`,
    },
    {
      id: "oxford",
      nombre: "Oxford Learner's Dictionaries",
      descripcion: "Definiciones en inglés pensadas para aprender; con pronunciación.",
      grupo: "referencia",
      url: `https://www.oxfordlearnersdictionaries.com/definition/english/${conGuiones(palabra)}`,
    },
    {
      id: "merriam",
      nombre: "Merriam-Webster",
      descripcion: "Diccionario de inglés de referencia, con uso y etimología.",
      grupo: "referencia",
      url: `https://www.merriam-webster.com/dictionary/${conGuiones(palabra)}`,
    },
    {
      id: "cambridge",
      nombre: "Cambridge Dictionary (inglés-español)",
      descripcion: "Traducción directa con ejemplos de uso.",
      grupo: "traduccion",
      url: `https://dictionary.cambridge.org/dictionary/english-spanish/${conGuiones(palabra)}`,
    },
    {
      id: "wordreference",
      nombre: "WordReference (inglés-español)",
      descripcion: "Varias traducciones y foros para los casos dudosos.",
      grupo: "traduccion",
      url: `https://www.wordreference.com/enes/${conEspacios(palabra)}`,
    },
    {
      id: "linguee",
      nombre: "Linguee (inglés-español)",
      descripcion: "Frases reales traducidas, para ver la palabra en contexto.",
      grupo: "traduccion",
      url: `https://www.linguee.com/english-spanish/search?source=auto&query=${conEspacios(palabra)}`,
    },
  ];
}

export const TITULO_GRUPO: Record<GrupoFuente, string> = {
  oficial: "Oficial · español",
  referencia: "Diccionarios de referencia · inglés",
  traduccion: "Traducción con ejemplos · inglés-español",
};

export type Definicion = { categoria: string; definiciones: string[] };

export type ResultadoIngles = {
  palabra: string;
  fonetica: string;
  significados: Definicion[];
};

/** Lee la respuesta de dictionaryapi.dev. Devuelve null si no hay entradas. */
export function leerDefiniciones(json: unknown): ResultadoIngles | null {
  if (!Array.isArray(json) || json.length === 0) return null;
  const entrada = json[0] as Record<string, unknown>;
  const meanings = Array.isArray(entrada.meanings) ? (entrada.meanings as Record<string, unknown>[]) : [];
  const significados: Definicion[] = meanings.map((m) => {
    const defs = Array.isArray(m.definitions) ? (m.definitions as Record<string, unknown>[]) : [];
    return {
      categoria: String(m.partOfSpeech ?? ""),
      definiciones: defs.slice(0, 3).map((d) => String(d.definition ?? "")).filter(Boolean),
    };
  }).filter((d) => d.definiciones.length > 0);
  const fonetica = String(entrada.phonetic ?? "");
  return { palabra: String(entrada.word ?? ""), fonetica, significados };
}

/** Lee la respuesta de MyMemory. Ordena por puntaje y quita repetidas. */
export function leerTraducciones(json: unknown, max = 5): string[] {
  if (!json || typeof json !== "object") return [];
  const obj = json as Record<string, unknown>;
  const matches = Array.isArray(obj.matches) ? (obj.matches as Record<string, unknown>[]) : [];
  const ordenadas = [...matches].sort((a, b) => Number(b.match ?? 0) - Number(a.match ?? 0));
  const vistas = new Set<string>();
  const salida: string[] = [];
  for (const m of ordenadas) {
    const t = String(m.translation ?? "").trim();
    const clave = t.toLowerCase();
    if (!t || vistas.has(clave)) continue;
    vistas.add(clave);
    salida.push(t);
    if (salida.length === max) break;
  }
  if (salida.length === 0) {
    const principal = obj.responseData && typeof obj.responseData === "object" ? String((obj.responseData as Record<string, unknown>).translatedText ?? "").trim() : "";
    if (principal) salida.push(principal);
  }
  return salida;
}
