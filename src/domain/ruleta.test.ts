import { describe, expect, it } from "vitest";
import { eligibleParticipants, pickParticipant, remainingInRound, wheelAngleFor, type Participant } from "./ruleta";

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
