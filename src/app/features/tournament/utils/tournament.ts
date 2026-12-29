// Lo que ligas y copas tienen en común de cara al resto de la app: a dónde llevan y
// cómo se nombran. Las dos son femeninas, así que alcanza con cambiar el sustantivo.

export type TournamentType = 'LEAGUE' | 'CUP';

export interface TournamentRef {
  type: TournamentType;
  id: string;
}

export const TOURNAMENT_NOUN: Record<TournamentType, 'liga' | 'copa'> = {
  LEAGUE: 'liga',
  CUP: 'copa',
};

const ROUTE_ROOT: Record<TournamentType, string> = { LEAGUE: '/league', CUP: '/cup' };

export function tournamentRoute({ type, id }: TournamentRef): string[] {
  return [ROUTE_ROOT[type], id];
}

export function backToTournamentLabel({ type }: TournamentRef): string {
  return `Volver a la ${TOURNAMENT_NOUN[type]}`;
}

/** Torneo que no deja al jugador hacer otra cosa, con el motivo listo para mostrar. */
export interface TournamentBlock {
  type: TournamentType;
  reason: string;
}
