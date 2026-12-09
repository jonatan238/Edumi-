import { describe, expect, it } from "vitest";
import { buildExport, parseExport, parseItemsCsv } from "./exchange";

describe("CSV de ítems", () => {
  it("separa ítems válidos de los que tienen errores, con número de línea", () => {
    const csv = [
      "tipo,enunciado,respuesta_correcta,opciones_incorrectas,texto,valor",
      "pregunta,What is go?,gone,went | goes,,",
      "pregunta,Sin respuesta,,,,",
      "afirmacion,,,,Go es irregular,verdadero",
      "inventado,x,,,,",
    ].join("\n");
    const report = parseItemsCsv(csv);
    expect(report.valid).toHaveLength(2);
    expect(report.errors.map((e) => e.line)).toEqual([3, 5]);
  });

  it("exige la columna tipo", () => {
    expect(() => parseItemsCsv("enunciado\nHola")).toThrow(/tipo/);
  });
});

describe("JSON de colecciones", () => {
  it("exporta e importa sin perder ítems y rechaza otra versión", () => {
    const exported = buildExport({ name: "Present Perfect", description: "" }, [
      { item_type: "palabra", language: "en", level: "B1", difficulty: "media", data: { texto: "experience" } },
    ]);
    const back = parseExport(JSON.stringify(exported));
    expect(back.items).toHaveLength(1);
    expect(back.collection.name).toBe("Present Perfect");
    expect(() => parseExport(JSON.stringify({ ...exported, version: 99 }))).toThrow(/Versión/);
    expect(() => parseExport("no json")).toThrow(/JSON/);
  });

  it("rechaza ítems incompletos antes de escribir", () => {
    const bad = { format: "classroom-os.items", version: 1, collection: { name: "x" }, items: [{ item_type: "palabra", data: {} }] };
    expect(() => parseExport(JSON.stringify(bad))).toThrow(/Falta completar/);
  });
});
