import { describe, expect, it } from "vitest";
import { buildTriviaQuestions, shuffle } from "./trivia";
import { parseBlanks, validateItemData, splitLines } from "./items";
import { countText } from "./text";

const item = (id: string, data: Record<string, unknown>, item_type = "pregunta") => ({ id, item_type, data });

describe("Trivia: preguntas desde ítems", () => {
  it("arma opciones con la correcta entre 2 y 4 opciones y marca su clave", () => {
    const { questions, skipped } = buildTriviaQuestions(
      [item("p1", { enunciado: "She ___ in Paris since 2020.", respuesta_correcta: "has lived", opciones_incorrectas: "lives\nis living\nlived", explicacion: "Present perfect." })],
      () => 0.5,
    );
    expect(skipped).toHaveLength(0);
    expect(questions).toHaveLength(1);
    const q = questions[0];
    expect(q.options).toHaveLength(4);
    expect(q.options.map((o) => o.key)).toEqual(["A", "B", "C", "D"]);
    const correct = q.options.find((o) => o.key === q.correctKey);
    expect(correct?.text).toBe("has lived");
  });

  it("omite ítems sin opciones incorrectas (no hay trivia posible)", () => {
    const { questions, skipped } = buildTriviaQuestions([item("p2", { enunciado: "Q", respuesta_correcta: "A", opciones_incorrectas: "" })]);
    expect(questions).toHaveLength(0);
    expect(skipped).toEqual(["Q"]);
  });

  it("ignora ítems que no son preguntas", () => {
    const { questions } = buildTriviaQuestions([item("a1", { texto: "x" }, "afirmacion")]);
    expect(questions).toHaveLength(0);
  });

  it("shuffle conserva todos los elementos", () => {
    expect(shuffle([1, 2, 3, 4], () => 0.3).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("Ítems del contenido compartido", () => {
  it("valida campos obligatorios por tipo", () => {
    expect(validateItemData("pregunta", { enunciado: "¿?", respuesta_correcta: "" })).toHaveLength(1);
    expect(validateItemData("pregunta", { enunciado: "¿?", respuesta_correcta: "x" })).toHaveLength(0);
    expect(validateItemData("par", { elemento_a: "a" })).toHaveLength(2);
  });

  it("separa listas por línea y por coma", () => {
    expect(splitLines("uno\n\n dos ")).toEqual(["uno", "dos"]);
  });

  it("lee huecos marcados entre corchetes", () => {
    const { parts, answers } = parseBlanks("She [has been/'s been] living here since 2020.");
    expect(answers).toEqual(["has been/'s been"]);
    expect(parts).toEqual(["She ", " living here since 2020."]);
  });
});

describe("Contador de texto", () => {
  it("cuenta palabras, caracteres y párrafos sin conexión", () => {
    const c = countText("Hola mundo.\n\nChau.");
    expect(c.words).toBe(3);
    expect(c.paragraphs).toBe(2);
    expect(c.charsWithoutSpaces).toBe(15);
    expect(countText("   ").words).toBe(0);
  });
});
