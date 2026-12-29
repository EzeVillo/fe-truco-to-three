import type { JoinResponse } from '../../core/models/match.models';
import { tournamentRoute } from '../../features/tournament/utils/tournament';

/** Ruta de aquello a lo que uno se sumó, por código o invitación. */
export function joinTargetRoute({
  targetType,
  targetId,
}: Pick<JoinResponse, 'targetType' | 'targetId'>): string[] {
  return targetType === 'MATCH'
    ? ['/match', targetId]
    : tournamentRoute({ type: targetType, id: targetId });
}
