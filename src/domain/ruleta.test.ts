import { describe, expect, it } from "vitest";
import { angleDelta, eligibleParticipants, pickParticipant, remainingInRound, slicesPassed, wheelAngleFor, type Participant } from "./ruleta";

const students: Participant[] = [
  { id: "1", name: "Agustina", active: true },
  { id: "2", name: "Bautista", active: true },
  { id: "3", name: "Camila", active: false },
  { id: "4", name: "Delfina", active: true },
];

describe("Ruleta de alumnos", () => {
  it("excluye alumnos inactivos salvo que se pida incluirlos", () => {
    expect(eligibleParticipants(students, { includeExcluded: false }).map((s) => s.id)).toEqual(["1", "2", "4"]);
    expect(eligibleParticipants(students, { includeExcluded: true })).toHaveLength(4);
  });

  it("no repite dentro de la ronda hasta agotar a todos", () => {
    const eligible = eligibleParticipants(students, { includeExcluded: false });
    const drawn: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < eligible.length; i++) {
      const candidates = remainingInRound(eligible, drawn, { noRepeat: true });
      const winner = pickParticipant(candidates, () => 0.99);
      expect(winner).not.toBeNull();
      expect(seen.has(winner!.id)).toBe(false);
      seen.add(winner!.id);
      drawn.push(winner!.id);
    }
    expect(remainingInRound(eligible, drawn, { noRepeat: true })).toHaveLength(0);
    expect(pickParticipant([], Math.random)).toBeNull();
  });

  it("con 'no repetir' apagado, todos siguen disponibles", () => {
    const eligible = eligibleParticipants(students, { includeExcluded: false });
    expect(remainingInRound(eligible, ["1", "2"], { noRepeat: false })).toHaveLength(3);
  });

  it("el ángulo final deja el segmento ganador bajo el puntero", () => {
    const total = 4;
    const winner = 1;
    const angle = wheelAngleFor(winner, total, 0);
    // Rotar la rueda `angle` grados mueve el punto a 360 - angle respecto del segmento original.
    const under = (360 - (angle % 360)) % 360;
    const slice = 360 / total;
    expect(Math.floor(under / slice)).toBe(winner);
  });
});

describe("giro de la rueda para los tictac", () => {
  it("toma el camino corto al cruzar 0 grados", () => {
    expect(angleDelta(350, 10)).toBe(20);
    expect(angleDelta(10, 350)).toBe(-20);
    expect(angleDelta(100, 130)).toBe(30);
  });

  it("cuenta las casillas que pasaron por el puntero", () => {
    // Cuatro casillas de 90 grados: dar una vuelta completa pasa por 4 casillas.
    expect(slicesPassed(359, 90)).toBe(3);
    expect(slicesPassed(360, 90)).toBe(4);
    expect(slicesPassed(-720, 90)).toBe(8);
    expect(slicesPassed(45, 90)).toBe(0);
  });

  it("sumando pasos chicos, un giro de dos vueltas da 8 tictac con 4 casillas", () => {
    let prev = 0;
    let total = 0;
    for (let deg = 0; deg <= 720; deg += 6) {
      const current = deg % 360 > 180 ? deg % 360 - 360 : deg % 360;
      total += angleDelta(prev, current);
      prev = current;
    }
    expect(slicesPassed(total, 90)).toBe(8);
  });
});
