/**
 * Modos de la Ruleta además de Alumnos (sección 3.2): sorteos, equipos, letras y números y preguntas.
 * Funciones puras: el azar se inyecta para poder probarlas.
 */

export type Random = () => number;

/** Elige `count` ganadores distintos entre los candidatos (sin repetir). */
export function pickWinners<T>(candidates: T[], count: number, random: Random = Math.random): T[] {
  const pool = [...candidates];
  const winners: T[] = [];
  const n = Math.max(0, Math.min(count, pool.length));
  for (let i = 0; i < n; i++) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
    winners.push(pool.splice(index, 1)[0]);
  }
  return winners;
}

export interface TeamPlan<T> {
  name: string;
  members: T[];
}

export const TEAM_NAMES = ["Equipo Rojo", "Equipo Azul", "Equipo Verde", "Equipo Violeta", "Equipo Naranja", "Equipo Rosa", "Equipo Celeste", "Equipo Gris"];

/**
 * Arma equipos al azar. Se puede dividir por cantidad de equipos o por cantidad de alumnos por equipo.
 * Con `balanced` los tamaños difieren como máximo en uno.
 */
export function buildTeams<T>(
  people: T[],
  by: { kind: "cantidad"; teams: number } | { kind: "alumnos"; perTeam: number },
  random: Random = Math.random,
): TeamPlan<T>[] {
  const shuffled = pickWinners(people, people.length, random);
  const teamCount =
    by.kind === "cantidad" ? Math.max(1, Math.min(by.teams, shuffled.length || 1)) : Math.max(1, Math.ceil(shuffled.length / Math.max(1, by.perTeam)));
  const teams: TeamPlan<T>[] = Array.from({ length: teamCount }, (_, i) => ({
    name: TEAM_NAMES[i] ?? `Equipo ${i + 1}`,
    members: [],
  }));
  shuffled.forEach((person, i) => teams[i % teamCount].members.push(person));
  return teams.filter((t) => t.members.length > 0);
}

/** Mueve a una persona de un equipo a otro (para ajustar antes de confirmar). */
export function moveMember<T>(teams: TeamPlan<T>[], member: T, toIndex: number): TeamPlan<T>[] {
  return teams.map((team, i) => {
    const members = team.members.filter((m) => m !== member);
    if (i === toIndex) members.push(member);
    return { ...team, members };
  });
}

/** Letra al azar del abecedario indicado (sin repetir dentro de la ronda). */
export function pickLetter(letters: string[], used: string[], random: Random = Math.random): string | null {
  const pool = letters.filter((l) => !used.includes(l));
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** Número entero al azar entre `min` y `max`, ambos incluidos. */
export function pickNumber(min: number, max: number, random: Random = Math.random): number {
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return low + Math.floor(random() * (high - low + 1));
}
