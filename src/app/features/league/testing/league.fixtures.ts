import type { LeagueFixture, LeagueState } from '../models/league.models';

/** Cruce de prueba: por defecto, todavía sin jugar. */
export function fixtureOf(
  playerOne: string,
  playerTwo: string | null,
  overrides: Partial<LeagueFixture> = {},
): LeagueFixture {
  return {
    fixtureId: `${playerOne}-${playerTwo ?? 'libre'}`,
    matchdayNumber: 1,
    playerOne,
    playerTwo,
    matchId: null,
    winner: null,
    status: playerTwo === null ? 'LIBRE' : 'SCHEDULED',
    ...overrides,
  };
}

/** Liga de ana (creadora), beto y carla, en espera de quien falte. */
export function leagueOf(overrides: Partial<LeagueState> = {}): LeagueState {
  return {
    leagueId: 'l1',
    status: 'WAITING_FOR_PLAYERS',
    host: 'ana',
    totalSlots: 3,
    occupiedSlots: 2,
    canStart: false,
    participants: [
      { player: 'ana', creator: true },
      { player: 'beto', creator: false },
    ],
    standings: [],
    winners: [],
    matchdays: [],
    visibility: 'PRIVATE',
    joinCode: 'LIGA1234',
    lobbyTimeoutDeadline: null,
    ...overrides,
  };
}

/** La misma liga en juego: ana ya le ganó a beto y le toca carla. */
export function playingLeague(overrides: Partial<LeagueState> = {}): LeagueState {
  return leagueOf({
    status: 'IN_PROGRESS',
    occupiedSlots: 3,
    participants: [
      { player: 'ana', creator: true },
      { player: 'beto', creator: false },
      { player: 'carla', creator: false },
    ],
    standings: [
      { player: 'carla', wins: 0 },
      { player: 'beto', wins: 0 },
      { player: 'ana', wins: 1 },
    ],
    winners: ['ana'],
    matchdays: [
      {
        matchdayNumber: 1,
        fixtures: [
          fixtureOf('ana', 'beto', { matchId: 'm1', winner: 'ana', status: 'FINISHED' }),
          fixtureOf('carla', null),
        ],
      },
      {
        matchdayNumber: 2,
        fixtures: [
          fixtureOf('carla', 'ana', { matchdayNumber: 2, matchId: 'm2', status: 'PENDING' }),
          fixtureOf('beto', null, { matchdayNumber: 2 }),
        ],
      },
      {
        matchdayNumber: 3,
        fixtures: [
          fixtureOf('beto', 'carla', { matchdayNumber: 3 }),
          fixtureOf('ana', null, { matchdayNumber: 3 }),
        ],
      },
    ],
    ...overrides,
  });
}
