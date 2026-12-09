import { describe, expect, it } from "vitest";
import { completarEspaciosQuestions, detectarErroresQuestions, gameSetup, verdaderoFalsoQuestions } from "./games";

const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("verdadero o falso", () => {
  it("convierte afirmaciones en preguntas de dos opciones con la clave correcta", () => {
    const items = [
      { id: "a", item_type: "afirmacion", data: JSON.stringify({ texto: "Go es irregular.", valor: "verdadero" }) },
      { id: "b", item_type: "afirmacion", data: JSON.stringify({ texto: "", valor: "falso" }) },
    ];
    const { questions, skipped } = verdaderoFalsoQuestions(items, seq([0]));
    expect(questions).toHaveLength(1);
    expect(skipped).toEqual(["b"]);
    const correct = questions[0].options.find((o) => o.key === questions[0].correctKey);
    expect(correct?.text).toBe("Verdadero");
    expect(questions[0].options).toHaveLength(2);
  });
});

describe("completar espacios", () => {
  it("usa el primer hueco y arma alternativas con otros huecos del contenido", () => {
    const items = [
      { id: "s1", item_type: "oracion", data: JSON.stringify({ texto: "She [has lived] in Paris since 2020." }) },
      { id: "s2", item_type: "oracion", data: JSON.stringify({ texto: "They [have been] here." }) },
      { id: "s3", item_type: "oracion", data: JSON.stringify({ texto: "We [will go] tomorrow." }) },
      { id: "s4", item_type: "oracion", data: JSON.stringify({ texto: "Sin huecos." }) },
    ];
    const { questions } = completarEspaciosQuestions(items, seq([0.3]));
    expect(questions).toHaveLength(3);
    const first = questions.find((q) => q.id === "s1")!;
    expect(first.prompt).toContain("_____");
    expect(first.options.map((o) => o.text)).toContain("has lived");
    expect(new Set(first.options.map((o) => o.text)).size).toBe(first.options.length);
  });
});

describe("detectar errores", () => {
  it("usa la oración correcta y su versión con error", () => {
    const items = [{ id: "o", item_type: "oracion", data: JSON.stringify({ texto: "She has gone.", version_error: "She has went.", correccion: "gone" }) }];
    const { questions } = detectarErroresQuestions(items, seq([0]));
    expect(questions).toHaveLength(1);
    expect(questions[0].options.map((o) => o.text).sort()).toEqual(["She has gone.", "She has went."]);
  });
});

describe("gameSetup", () => {
  it("rechaza tipos que todavía no tienen motor de juego", () => {
    const { setup } = gameSetup({ kind: "verdadero_falso", name: "VoF", items: [], teamIds: ["rojo"], timerSecs: 0, random: seq([0]) });
    expect(setup.kind).toBe("verdadero_falso");
    expect(setup.questions).toHaveLength(0);
  });
});
