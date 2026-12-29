// Derivaciones puras del estado de copa para mostrarlo.

import { BOUT_STATUS } from '../../../core/models/enums';
import type { CupBout, CupRound, CupState } from '../models/cup.models';

export type ViewerCupTurn =
  | { kind: 'play'; matchId: string; rival: string; roundName: string }
  /** `rivals`: los dos que juegan por enfrentarlo; null si todavía no se sabe quiénes son. */
  | { kind: 'wait'; roundName: string; rivals: [string, string] | null }
  | { kind: 'out'; roundName: string | null };

/** Jugadores que pasan de ronda sin jugar: los que faltan para llegar a 4 u 8. */
export function byeCount(players: number): number {
  return (players <= 4 ? 4 : 8) - players;
}

export function boutHas(bout: CupBout, player: string | null): boolean {
  return player !== null && (bout.playerOne === player || bout.playerTwo === player);
}

/** Rondas y cruces en el orden del cuadro; el backend no garantiza ninguno de los dos. */
export function sortedRounds(cup: CupState): CupRound[] {
  return [...cup.rounds]
    .sort((a, b) => a.roundNumber - b.roundNumber)
    .map((round) => ({
      ...round,
      bouts: [...round.bouts].sort((a, b) => a.bracketPosition - b.bracketPosition),
    }));
}

/** «la final», «la semifinal», «cuartos de final»: para usar después de «en» o «a». */
export function roundInSentence(roundName: string): string {
  const name = roundName.toLowerCase();
  return name === 'final' || name === 'semifinal' ? `la ${name}` : name;
}

/** Qué le toca al jugador: jugar ya, esperar a su rival o nada más porque quedó afuera. */
export function viewerCupTurn(cup: CupState, viewer: string | null): ViewerCupTurn {
  const rounds = sortedRounds(cup);
  // El cruce más avanzado al que llegó es el que dice cómo está.
  const round = rounds.filter(({ bouts }) => bouts.some((bout) => boutHas(bout, viewer))).at(-1);
  const bout = round?.bouts.find((candidate) => boutHas(candidate, viewer));
  if (!round || !bout || viewer === null) {
    return { kind: 'out', roundName: null };
  }

  const { roundName } = round;
  if (bout.status === BOUT_STATUS.FINISHED && bout.winner !== viewer) {
    return { kind: 'out', roundName };
  }
  if (bout.status === BOUT_STATUS.PENDING && bout.matchId !== null) {
    const rival = bout.playerOne === viewer ? bout.playerTwo : bout.playerOne;
    return { kind: 'play', matchId: bout.matchId, rival: rival ?? '', roundName };
  }
  return { kind: 'wait', roundName, rivals: rivalsFor(rounds, bout, viewer) };
}

/** Los que juegan en la ronda anterior por el otro lugar de este cruce. */
function rivalsFor(rounds: CupRound[], bout: CupBout, viewer: string): [string, string] | null {
  const otherSide = bout.playerOne === viewer ? 1 : 0;
  const feeder = rounds
    .find((round) => round.roundNumber === bout.roundNumber - 1)
    ?.bouts.find((candidate) => candidate.bracketPosition === bout.bracketPosition * 2 + otherSide);
  return feeder?.playerOne && feeder.playerTwo ? [feeder.playerOne, feeder.playerTwo] : null;
}
