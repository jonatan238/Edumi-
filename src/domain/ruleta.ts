/**
 * Lógica de la Ruleta de alumnos (sección 3.2).
 * Sin estado global: cada función recibe lo que necesita y devuelve un resultado nuevo.
 */

export interface Participant {
  id: string;
  name: string;
  active: boolean;
}

export interface RoundOptions {
  /** No repetir alumnos dentro de la ronda. */
  noRepeat: boolean;
  /** Incluir alumnos excluidos temporalmente. */
  includeExcluded: boolean;
}

/** Alumnos que pueden entrar en la ruleta según la configuración. */
export function eligibleParticipants(students: Participant[], options: Pick<RoundOptions, "includeExcluded">): Participant[] {
  return students.filter((s) => options.includeExcluded || s.active);
}

/** Alumnos que todavía pueden salir en la ronda actual. */
export function remainingInRound(
  eligible: Participant[],
  drawnIds: readonly string[],
  options: Pick<RoundOptions, "noRepeat">,
): Participant[] {
  if (!options.noRepeat) return eligible;
  const drawn = new Set(drawnIds);
  return eligible.filter((s) => !drawn.has(s.id));
}

/** Elige un alumno al azar entre los candidatos. `random` se inyecta para poder probarlo. */
export function pickParticipant(candidates: Participant[], random: () => number = Math.random): Participant | null {
  if (candidates.length === 0) return null;
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length));
  return candidates[index];
}

/**
 * Ángulo final de la rueda para que `winnerIndex` quede bajo el puntero (arriba).
 * `turns` agrega vueltas completas para que la animación se vea.
 */
export function wheelAngleFor(winnerIndex: number, total: number, turns = 5): number {
  if (total <= 0) return 0;
  const slice = 360 / total;
  // El puntero está arriba (0°). El segmento i empieza en i * slice, su centro en (i + 0.5) * slice.
  const centerOfWinner = (winnerIndex + 0.5) * slice;
  return turns * 360 + (360 - centerOfWinner);
}

/** Diferencia entre dos ángulos de la rueda, tomando el camino corto (-180 a 180 grados). */
export function angleDelta(prev: number, next: number): number {
  let d = next - prev;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Cuántas casillas pasaron por el puntero según el giro total acumulado, en grados. */
export function slicesPassed(totalDegrees: number, sliceDegrees: number): number {
  return Math.floor(Math.abs(totalDegrees) / sliceDegrees);
}
