import { describe, expect, it } from "vitest";
import { displayName } from "./profile";

describe("nombre para el saludo", () => {
  it("pone la primera letra en mayúscula", () => {
    expect(displayName("jonat")).toBe("Jonat");
  });

  it("ignora espacios y devuelve null si no hay nombre", () => {
    expect(displayName("   ")).toBeNull();
    expect(displayName("  ana ")).toBe("Ana");
  });
});
