import type { MatchFormat } from '../../../core/models/match.models';
import { matchFormatToSetsToPlay } from '../../../core/models/match.models';

/** Puntos justos con los que se gana el set; pasarse lo hace perder. */
export const WINNING_POINTS = 3;

export type Side = 'us' | 'them';

export interface SideScore {
  /** Puntos del set en curso. */
  readonly points: number;
  /** Sets ganados en la partida. */
  readonly sets: number;
}

export type Score = Readonly<Record<Side, SideScore>>;

export interface SetResult {
  winner: Side;
  /** Quién perdió el set por pasarse de 3, o `null` si se ganó con 3 justos. */
  busted: Side | null;
  /** Sets ganados por cada lado, contando este. */
  sets: Record<Side, number>;
  matchFinished: boolean;
}

export const EMPTY_SCORE: Score = {
  us: { points: 0, sets: 0 },
  them: { points: 0, sets: 0 },
};

export function rivalOf(side: Side): Side {
  return side === 'us' ? 'them' : 'us';
}

function bustedSide(score: Score): Side | null {
  if (score.us.points > WINNING_POINTS) {
    return 'us';
  }
  return score.them.points > WINNING_POINTS ? 'them' : null;
}

/**
 * Con un lado en 3 sólo puede seguir sumando ese lado (se pasó en la misma mano).
 * Con un lado quemado ya no suma nadie.
 */
export function canAddPoint(score: Score, side: Side): boolean {
  return bustedSide(score) === null && score[rivalOf(side)].points < WINNING_POINTS;
}

export function addPoint(score: Score, side: Side): Score {
  if (!canAddPoint(score, side)) {
    return score;
  }
  return { ...score, [side]: { ...score[side], points: score[side].points + 1 } };
}

export function subtractPoint(score: Score, side: Side): Score {
  if (score[side].points === 0) {
    return score;
  }
  return { ...score, [side]: { ...score[side], points: score[side].points - 1 } };
}

/** Resultado del set si el puntaje actual lo cierra, o `null` si se sigue jugando. */
export function resolveSet(score: Score, format: MatchFormat): SetResult | null {
  const busted = bustedSide(score);
  let winner: Side;
  if (busted) {
    winner = rivalOf(busted);
  } else if (score.us.points === WINNING_POINTS) {
    winner = 'us';
  } else if (score.them.points === WINNING_POINTS) {
    winner = 'them';
  } else {
    return null;
  }

  const sets = { us: score.us.sets, them: score.them.sets };
  sets[winner] += 1;
  const setsToWin = Math.ceil(matchFormatToSetsToPlay(format) / 2);
  return { winner, busted, sets, matchFinished: sets[winner] >= setsToWin };
}
