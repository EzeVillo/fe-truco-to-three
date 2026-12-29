// Derivaciones puras del estado de liga para mostrarlo.

import { FIXTURE_STATUS } from '../../../core/models/enums';
import type { LeagueFixture, LeagueState } from '../models/league.models';

export interface StandingRow {
  /** Puesto compartido en caso de empate (1, 1, 3…). */
  position: number;
  player: string;
  played: number;
  wins: number;
  isViewer: boolean;
}

export type ViewerTurn =
  | { kind: 'play'; matchId: string; rival: string }
  | { kind: 'wait'; rival: string }
  /** Se le venció el tiempo en una partida y perdió las que le quedaban. */
  | { kind: 'out' }
  | { kind: 'done' };

function plays(fixture: LeagueFixture, player: string): boolean {
  return fixture.playerOne === player || fixture.playerTwo === player;
}

export function rivalOf(fixture: LeagueFixture, player: string): string {
  return fixture.playerOne === player ? (fixture.playerTwo ?? '') : fixture.playerOne;
}

function allFixtures(league: LeagueState): LeagueFixture[] {
  return [...league.matchdays]
    .sort((a, b) => a.matchdayNumber - b.matchdayNumber)
    .flatMap((day) => day.fixtures);
}

/** Tabla ordenada por victorias. El backend no garantiza el orden de los empates. */
export function standingRows(league: LeagueState, viewer: string | null): StandingRow[] {
  const joinOrder = new Map(league.participants.map((p, index) => [p.player, index]));
  const orderOf = (player: string): number => joinOrder.get(player) ?? joinOrder.size;
  const finished = allFixtures(league).filter((f) => f.status === FIXTURE_STATUS.FINISHED);

  const sorted = [...league.standings].sort(
    (a, b) => b.wins - a.wins || orderOf(a.player) - orderOf(b.player),
  );
  return sorted.map(({ player, wins }) => ({
    position: sorted.findIndex((other) => other.wins === wins) + 1,
    player,
    played: finished.filter((fixture) => plays(fixture, player)).length,
    wins,
    isViewer: player === viewer,
  }));
}

/** Qué le toca al jugador: jugar ya, esperar rival o nada más. */
export function viewerTurn(league: LeagueState, viewer: string | null): ViewerTurn {
  if (viewer === null) {
    return { kind: 'done' };
  }
  const mine = allFixtures(league).filter((fixture) => plays(fixture, viewer));

  const active = mine.find((f) => f.status === FIXTURE_STATUS.PENDING && f.matchId !== null);
  if (active?.matchId) {
    return { kind: 'play', matchId: active.matchId, rival: rivalOf(active, viewer) };
  }
  const next = mine.find(
    (f) => f.status === FIXTURE_STATUS.PENDING || f.status === FIXTURE_STATUS.SCHEDULED,
  );
  if (next) {
    return { kind: 'wait', rival: rivalOf(next, viewer) };
  }
  // Las que se dan por perdidas se resuelven sin que la partida llegue a crearse.
  const lostUnplayed = mine.some(
    (f) =>
      f.status === FIXTURE_STATUS.FINISHED &&
      f.matchId === null &&
      f.winner !== null &&
      f.winner !== viewer,
  );
  return { kind: lostUnplayed ? 'out' : 'done' };
}

/** «ana», «ana y beto», «ana, beto e inés». */
export function joinNames(names: readonly string[]): string {
  if (names.length < 2) {
    return names[0] ?? '';
  }
  const last = names[names.length - 1];
  const conjunction = /^h?[ií](?![aeou])/i.test(last) ? 'e' : 'y';
  return `${names.slice(0, -1).join(', ')} ${conjunction} ${last}`;
}
