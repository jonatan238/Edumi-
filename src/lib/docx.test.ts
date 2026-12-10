import { describe, expect, it } from "vitest";
import { Packer } from "docx";
import { planDocument, sheetDocument } from "./docx";

describe("exportación a Word", () => {
  it("una planificación genera un archivo .docx válido (es un zip)", async () => {
    const buffer = await Packer.toBuffer(
      planDocument({
        name: "Present Perfect",
        starts: "2026-12-10T14:00:00.000Z",
        duration: 50,
        objectives: "Usar el present perfect.",
        contents: "Have/has + participio.",
        activities: [{ phase: "Inicio", title: "Calentamiento", minutes: 10 }],
        closing: "",
        resources: "",
        observations: "",
      }),
    );
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });

  it("una hoja de ejercicios genera un archivo .docx válido", async () => {
    const buffer = await Packer.toBuffer(
      sheetDocument({ title: "Hoja", instructions: "Respondé.", exercises: ["1. ¿Qué hiciste?\n   ____"] }),
    );
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });
});
