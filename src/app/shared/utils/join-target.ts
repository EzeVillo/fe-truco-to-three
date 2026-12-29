import type { JoinResponse } from '../../core/models/match.models';

/** Ruta de aquello a lo que uno se sumó (por código o invitación); null si todavía no hay pantalla (copas). */
export function joinTargetRoute({
  targetType,
  targetId,
}: Pick<JoinResponse, 'targetType' | 'targetId'>): string[] | null {
  switch (targetType) {
    case 'MATCH':
      return ['/match', targetId];
    case 'LEAGUE':
      return ['/league', targetId];
    default:
      return null;
  }
}
