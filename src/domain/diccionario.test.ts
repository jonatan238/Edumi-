import { describe, expect, it } from "vitest";
import { fuentesPara, leerDefiniciones, leerTraducciones, limpiarPalabra } from "./diccionario";

describe("limpiarPalabra", () => {
  it("quita espacios de los extremos y colapsa los internos", () => {
    expect(limpiarPalabra("  ice   cream ")).toBe("ice cream");
  });

  it("devuelve vacío si no hay texto", () => {
    expect(limpiarPalabra("   ")).toBe("");
  });
});

describe("fuentesPara", () => {
  it("no devuelve fuentes para una búsqueda vacía", () => {
    expect(fuentesPara("  ")).toEqual([]);
  });

  it("arma los enlaces de una palabra simple", () => {
    const urls = Object.fromEntries(fuentesPara("house").map((f) => [f.id, f.url]));
    expect(urls.rae).toBe("https://dle.rae.es/house");
    expect(urls.cambridge).toBe("https://dictionary.cambridge.org/dictionary/english-spanish/house");
    expect(urls.merriam).toBe("https://www.merriam-webster.com/dictionary/house");
  });

  it("usa guiones en las palabras compuestas para los diccionarios de inglés", () => {
    const urls = Object.fromEntries(fuentesPara("Ice Cream").map((f) => [f.id, f.url]));
    expect(urls.merriam).toBe("https://www.merriam-webster.com/dictionary/ice-cream");
    expect(urls.oxford).toBe("https://www.oxfordlearnersdictionaries.com/definition/english/ice-cream");
  });

  it("codifica caracteres especiales para que no rompan el enlace", () => {
    const rae = fuentesPara("niño/a?").find((f) => f.id === "rae");
    expect(rae?.url).toBe("https://dle.rae.es/ni%C3%B1o%2Fa%3F");
  });

  it("incluye al menos una fuente oficial", () => {
    expect(fuentesPara("casa").some((f) => f.grupo === "oficial")).toBe(true);
  });
});


describe("leerDefiniciones", () => {
  it("lee categorías y definiciones de dictionaryapi.dev", () => {
    const json = [
      {
        word: "house",
        phonetic: "/hʌʊs/",
        meanings: [
          { partOfSpeech: "noun", definitions: [{ definition: "A structure built or serving as an abode of human beings." }, { definition: "The people who live in a house; a household." }] },
          { partOfSpeech: "verb", definitions: [{ definition: "Provide shelter for." }] },
        ],
      },
    ];
    const r = leerDefiniciones(json);
    expect(r?.palabra).toBe("house");
    expect(r?.fonetica).toBe("/hʌʊs/");
    expect(r?.significados[0].categoria).toBe("noun");
    expect(r?.significados[0].definiciones).toHaveLength(2);
    expect(r?.significados[1].definiciones[0]).toBe("Provide shelter for.");
  });

  it("devuelve null si la palabra no existe", () => {
    expect(leerDefiniciones({ title: "No Definitions Found" })).toBeNull();
    expect(leerDefiniciones([])).toBeNull();
  });
});

describe("leerTraducciones", () => {
  it("ordena por puntaje y quita repetidas", () => {
    const json = {
      responseData: { translatedText: "albergar" },
      matches: [
        { translation: "albergar", match: 0.4 },
        { translation: "casa", match: 0.9 },
        { translation: "Casa", match: 0.5 },
        { translation: "hogar", match: 0.7 },
      ],
    };
    expect(leerTraducciones(json)).toEqual(["casa", "hogar", "albergar"]);
  });

  it("usa la traducción principal si no hay coincidencias", () => {
    expect(leerTraducciones({ responseData: { translatedText: "casa" }, matches: [] })).toEqual(["casa"]);
  });

  it("devuelve lista vacía si la respuesta no sirve", () => {
    expect(leerTraducciones(null)).toEqual([]);
  });
});
