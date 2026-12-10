import { describe, expect, it } from "vitest";
import { compareWords, words } from "./comparador";

describe("comparador de traducciones", () => {
  it("separa palabras ignorando espacios repetidos y saltos de línea", () => {
    expect(words("  hola \n mundo  ")).toEqual(["hola", "mundo"]);
  });

  it("marca solo lo que cambia en cada lado", () => {
    const result = compareWords("la casa roja", "la casa azul");
    expect(result?.left).toEqual([
      { text: "la casa", mark: "same" },
      { text: "roja", mark: "only" },
    ]);
    expect(result?.right).toEqual([
      { text: "la casa", mark: "same" },
      { text: "azul", mark: "only" },
    ]);
  });

  it("textos idénticos no tienen diferencias", () => {
    const result = compareWords("uno dos", "uno dos");
    expect(result?.left.every((p) => p.mark === "same")).toBe(true);
    expect(result?.right.every((p) => p.mark === "same")).toBe(true);
  });

  it("un texto vacío queda todo como diferencia del otro lado", () => {
    const result = compareWords("", "nada cambia");
    expect(result?.left).toEqual([]);
    expect(result?.right).toEqual([{ text: "nada cambia", mark: "only" }]);
  });

  it("rechaza textos demasiado largos", () => {
    const long = Array.from({ length: 1600 }, (_, i) => `p${i}`).join(" ");
    expect(compareWords(long, "corto")).toBeNull();
  });
});
