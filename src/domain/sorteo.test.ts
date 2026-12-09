import { describe, expect, it } from "vitest";
import { buildTeams, moveMember, pickLetter, pickNumber, pickWinners } from "./sorteo";

const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("sorteos", () => {
  it("elige ganadores distintos y no más de los disponibles", () => {
    const winners = pickWinners(["a", "b", "c"], 5, seq([0, 0, 0]));
    expect(winners).toHaveLength(3);
    expect(new Set(winners).size).toBe(3);
  });
});

describe("equipos", () => {
  it("divide por cantidad de equipos con tamaños parejos", () => {
    const teams = buildTeams([1, 2, 3, 4, 5, 6, 7], { kind: "cantidad", teams: 3 }, seq([0.1]));
    expect(teams).toHaveLength(3);
    const sizes = teams.map((t) => t.members.length).sort();
    expect(sizes[2] - sizes[0]).toBeLessThanOrEqual(1);
    expect(teams.flatMap((t) => t.members).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("divide por alumnos por equipo", () => {
    const teams = buildTeams(["a", "b", "c", "d", "e"], { kind: "alumnos", perTeam: 2 }, seq([0.5]));
    expect(teams).toHaveLength(3);
    expect(teams.flatMap((t) => t.members)).toHaveLength(5);
  });

  it("permite pasar un alumno de un equipo a otro", () => {
    const teams = [
      { name: "A", members: ["x", "y"] },
      { name: "B", members: ["z"] },
    ];
    const moved = moveMember(teams, "x", 1);
    expect(moved[0].members).toEqual(["y"]);
    expect(moved[1].members).toEqual(["z", "x"]);
  });
});

describe("letras y números", () => {
  it("no repite letras dentro de la ronda", () => {
    expect(pickLetter(["A", "B"], ["A"], () => 0)).toBe("B");
    expect(pickLetter(["A"], ["A"], () => 0)).toBeNull();
  });

  it("devuelve enteros dentro del rango", () => {
    expect(pickNumber(1, 10, () => 0)).toBe(1);
    expect(pickNumber(1, 10, () => 0.999)).toBe(10);
  });
});
