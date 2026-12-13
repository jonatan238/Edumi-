import { describe, expect, it } from "vitest";
import {
  REMIND_LATER_MS,
  REMIND_LATER_SECURITY_MS,
  isSecurityUpdate,
  remindAfterIso,
  shouldOffer,
  visibleNotes,
} from "./actualizaciones";

const NOW = Date.parse("2026-12-13T10:00:00.000Z");

describe("política de actualizaciones", () => {
  it("ofrece una versión nueva cuando no hay omisión ni posposición", () => {
    expect(shouldOffer({ version: "0.1.13", now: NOW })).toBe(true);
  });

  it("no vuelve a ofrecer una versión omitida, pero sí una más nueva", () => {
    expect(shouldOffer({ version: "0.1.13", skippedVersion: "0.1.13", now: NOW })).toBe(false);
    expect(shouldOffer({ version: "0.1.14", skippedVersion: "0.1.13", now: NOW })).toBe(true);
  });

  it("respeta «Recordarme más tarde» hasta la fecha guardada", () => {
    const later = remindAfterIso(NOW, false);
    expect(shouldOffer({ version: "0.1.13", remindAfter: later, now: NOW })).toBe(false);
    expect(shouldOffer({ version: "0.1.13", remindAfter: later, now: NOW + REMIND_LATER_MS + 1 })).toBe(true);
  });

  it("una fecha de posposición mal escrita no bloquea la oferta", () => {
    expect(shouldOffer({ version: "0.1.13", remindAfter: "no es fecha", now: NOW })).toBe(true);
  });

  it("las actualizaciones de seguridad vuelven a ofrecerse antes", () => {
    expect(remindAfterIso(NOW, true)).toBe(new Date(NOW + REMIND_LATER_SECURITY_MS).toISOString());
    expect(REMIND_LATER_SECURITY_MS).toBeLessThan(REMIND_LATER_MS);
  });
});

describe("marcado de seguridad en las notas", () => {
  it("reconoce el prefijo [Seguridad] sin importar mayúsculas ni espacios", () => {
    expect(isSecurityUpdate("[Seguridad] Corrige una falla de archivos")).toBe(true);
    expect(isSecurityUpdate("  [seguridad] otra cosa")).toBe(true);
    expect(isSecurityUpdate("Mejoras de la ruleta")).toBe(false);
    expect(isSecurityUpdate(undefined)).toBe(false);
  });

  it("quita el marcador de las novedades que se muestran", () => {
    expect(visibleNotes("[Seguridad] Corrige algo\nDetalle")).toBe("Corrige algo\nDetalle");
    expect(visibleNotes("Mejoras")).toBe("Mejoras");
    expect(visibleNotes(undefined)).toBe("");
  });
});
