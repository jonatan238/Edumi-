import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { call, isTauri } from "./backend";
import type { Sheet } from "../domain/compositor";

export interface PlanForDocx {
  name: string;
  starts: string;
  duration: number;
  objectives: string;
  contents: string;
  activities: { phase: string; title: string; minutes: number }[];
  closing: string;
  resources: string;
  observations: string;
}

/** Convierte texto con saltos de línea en párrafos de Word. */
function paragraphs(text: string, options: { bold?: boolean; size?: number } = {}): Paragraph[] {
  const lines = text.trim() ? text.split(/\r?\n/) : [""];
  return lines.map(
    (line) =>
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: line, bold: options.bold, size: options.size })],
      }),
  );
}

function section(title: string, body: string): Paragraph[] {
  return [
    new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 100 }, children: [new TextRun({ text: title, bold: true })] }),
    ...paragraphs(body || "—"),
  ];
}

/** Documento de Word con la planificación de la clase (mismo contenido que la versión imprimible). */
export function planDocument(plan: PlanForDocx): Document {
  const total = plan.activities.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
  const activities = plan.activities.length
    ? plan.activities.map((a) => `${a.phase} · ${a.title || "Sin título"} (${a.minutes || 0} min)`).join("\n")
    : "Sin actividades cargadas.";
  const when = plan.starts ? new Date(plan.starts).toLocaleString("es", { dateStyle: "long", timeStyle: "short" }) : "Sin fecha";
  return new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: plan.name || "Plan de clase", bold: true })] }),
          ...paragraphs(`${when} · Duración prevista: ${plan.duration || 0} min · Actividades: ${total} min`, { size: 20 }),
          ...section("Objetivos", plan.objectives),
          ...section("Contenidos", plan.contents),
          ...section("Actividades", activities),
          ...section("Cierre", plan.closing),
          ...section("Recursos", plan.resources),
          ...section("Observaciones", plan.observations),
        ],
      },
    ],
  });
}

/** Documento de Word con una hoja de ejercicios del compositor de Material. */
export function sheetDocument(sheet: Sheet): Document {
  return new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: sheet.title || "Hoja de ejercicios", bold: true })] }),
          ...paragraphs(sheet.instructions, { size: 22 }),
          new Paragraph({ spacing: { before: 200 }, children: [] }),
          ...sheet.exercises.flatMap((exercise) => paragraphs(exercise, { size: 24 })),
        ],
      },
    ],
  });
}

/** Guarda un documento de Word: diálogo nativo en la app de escritorio, descarga en el navegador. */
export async function saveDocx(defaultName: string, doc: Document): Promise<string | null> {
  const bytes = new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const path = await save({ defaultPath: `${defaultName}.docx`, filters: [{ name: "Word", extensions: ["docx"] }] });
    if (!path) return null;
    await call<void>("write_binary_file", { path, bytes: Array.from(bytes) });
    return path;
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${defaultName}.docx`;
  a.click();
  URL.revokeObjectURL(url);
  return `${defaultName}.docx`;
}
