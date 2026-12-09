import { describe, expect, it } from "vitest";
import { buildSheet } from "./compositor";

describe("compositor de actividades", () => {
  it("reemplaza el hueco entre corchetes por una línea", () => {
    const sheet = buildSheet({
      title: "Present Perfect",
      kind: "completar",
      count: 5,
      items: [{ item_type: "oracion", data: { texto: "She [has lived] in Paris since 2020." } }, { item_type: "pregunta", data: { enunciado: "x" } }],
    });
    expect(sheet.exercises).toHaveLength(1);
    expect(sheet.exercises[0]).toContain("_______");
    expect(sheet.exercises[0]).not.toContain("[");
  });

  it("respeta la cantidad pedida", () => {
    const items = Array.from({ length: 4 }, (_, i) => ({ item_type: "afirmacion", data: { texto: `Frase ${i}` } }));
    expect(buildSheet({ title: "t", kind: "verdadero_falso", items, count: 2 }).exercises).toHaveLength(2);
  });
});
