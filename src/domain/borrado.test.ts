import { describe, expect, it } from "vitest";
import { confirmaBorrado, FRASE_BORRADO } from "./borrado";

describe("confirmación del borrado completo", () => {
  it("acepta solo la frase exacta, con espacios alrededor", () => {
    expect(confirmaBorrado(FRASE_BORRADO)).toBe(true);
    expect(confirmaBorrado("  BORRAR TODO  ")).toBe(true);
  });

  it("rechaza frases parecidas o vacías", () => {
    expect(confirmaBorrado("")).toBe(false);
    expect(confirmaBorrado("borrar todo")).toBe(false);
    expect(confirmaBorrado("BORRAR")).toBe(false);
  });
});
