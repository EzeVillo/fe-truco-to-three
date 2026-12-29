import type { JoinResponse } from '../../core/models/match.models';

/** Ruta a la que lleva un código ya canjeado; null si todavía no hay pantalla (copas). */
export function joinTargetRoute({ targetType, targetId }: JoinResponse): string[] | null {
  switch (targetType) {
    case 'MATCH':
      return ['/match', targetId];
    case 'LEAGUE':
      return ['/league', targetId];
    default:
      return null;
  }
}
