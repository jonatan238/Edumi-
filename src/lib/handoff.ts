/**
 * Pasa equipos armados en la Ruleta al marcador del Modo clase (sección 10).
 * Vive solo en memoria: no se guarda en la base ni en la URL, porque tiene nombres de alumnos.
 */
export interface HandoffTeam {
  name: string;
  color: string;
}

let pending: HandoffTeam[] | null = null;

export function setPendingTeams(teams: HandoffTeam[]): void {
  pending = teams;
}

export function takePendingTeams(): HandoffTeam[] | null {
  const teams = pending;
  pending = null;
  return teams;
}
