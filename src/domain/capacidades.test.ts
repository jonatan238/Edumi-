import { describe, expect, it } from "vitest";
import { CAPACIDADES, PLAN_ACTUAL, PLAN_MINIMO, tieneCapacidad, type Plan } from "./capacidades";

describe("capacidades por plan", () => {
  it("cada capacidad tiene un plan mínimo definido", () => {
    for (const cap of CAPACIDADES) {
      expect(["free", "premium"]).toContain(PLAN_MINIMO[cap]);
    }
  });

  it("hoy todas son gratuitas, así que el plan actual las tiene todas", () => {
    for (const cap of CAPACIDADES) {
      expect(tieneCapacidad(PLAN_ACTUAL, cap)).toBe(true);
    }
  });

  it("un plan premium incluye todo lo gratuito", () => {
    for (const cap of CAPACIDADES) {
      expect(tieneCapacidad("premium", cap)).toBe(true);
    }
  });

  it("un plan desconocido no incluye ninguna capacidad", () => {
    for (const cap of CAPACIDADES) {
      expect(tieneCapacidad("inventado" as Plan, cap)).toBe(false);
    }
  });

  it("una capacidad que requiera premium se niega a free y se permite a premium", () => {
    // Mapa de prueba: no cambia la configuración real.
    const mapa = { ...PLAN_MINIMO, juegos: "premium" as Plan };
    expect(tieneCapacidad("free", "juegos", mapa)).toBe(false);
    expect(tieneCapacidad("premium", "juegos", mapa)).toBe(true);
    expect(tieneCapacidad("free", "ruleta", mapa)).toBe(true);
  });
});
