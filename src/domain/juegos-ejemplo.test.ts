import { describe, expect, it } from "vitest";
import { QUESTION_SPECS } from "./game-questions";
import { validateItemData } from "./items";
import { EJEMPLOS } from "./juegos-ejemplo";

describe("juegos de ejemplo", () => {
  it("hay un ejemplo por cada tipo de juego con preguntas", () => {
    const types = EJEMPLOS.map((e) => e.gameType).sort();
    expect(types).toEqual(Object.keys(QUESTION_SPECS).sort());
    for (const e of EJEMPLOS) expect(e.items.length).toBeGreaterThan(0);
  });

  it("cada pregunta cumple el formulario de su juego", () => {
    for (const example of EJEMPLOS) {
      const spec = QUESTION_SPECS[example.gameType];
      for (const item of example.items) {
        const payload: Record<string, unknown> = { ...(spec.defaults ?? {}) };
        for (const key of spec.keys) if (item[key]) payload[key] = item[key];
        expect(validateItemData(spec.itemType, payload), `${example.name}: ${JSON.stringify(item)}`).toEqual([]);
        for (const key of Object.keys(item)) expect(spec.keys, `${example.name}: campo ${key}`).toContain(key);
      }
    }
  });

  it("las reglas especiales de cada juego se cumplen", () => {
    for (const example of EJEMPLOS) {
      for (const item of example.items) {
        if (example.gameType === "verdadero_falso") expect(["verdadero", "falso"]).toContain(item.valor);
        if (example.gameType === "completar_espacios") expect(item.texto).toMatch(/\[.+\]/);
        if (example.gameType === "trivia") expect(item.opciones_incorrectas.split("\n").length).toBeLessThanOrEqual(3);
        if (example.gameType === "ahorcado") expect(item.texto).toMatch(/^[A-Z]+$/);
      }
    }
  });
});
