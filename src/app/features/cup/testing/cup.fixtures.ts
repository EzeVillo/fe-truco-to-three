import type { CupBout, CupRound, CupState } from '../models/cup.models';

/** Cruce de prueba: por defecto, con los dos jugadores y todavía sin partida. */
export function boutOf(
  roundNumber: number,
  bracketPosition: number,
  playerOne: string | null,
  playerTwo: string | null,
  overrides: Partial<CupBout> = {},
): CupBout {
  return {
    boutId: `b${roundNumber}-${bracketPosition}`,
    roundNumber,
    bracketPosition,
    playerOne,
    playerTwo,
    matchId: null,
    winner: null,
    status: 'AWAITING',
    ...overrides,
  };
}

/** Copa de ana (creadora) para 4, en espera de quien falte. */
export function cupOf(overrides: Partial<CupState> = {}): CupState {
  return {
    cupId: 'c1',
    status: 'WAITING_FOR_PLAYERS',
    host: 'ana',
    totalSlots: 4,
    occupiedSlots: 3,
    canStart: false,
    participants: [
      { player: 'ana', creator: true },
      { player: 'beto', creator: false },
      { player: 'carla', creator: false },
    ],
    rounds: [],
    champion: null,
    visibility: 'PRIVATE',
    joinCode: 'COPA1234',
    lobbyTimeoutDeadline: null,
    ...overrides,
  };
}

/** La misma copa en juego: ana ya le ganó a beto; carla y dani siguen jugando. */
export function playingCup(overrides: Partial<CupState> = {}): CupState {
  return cupOf({
    status: 'IN_PROGRESS',
    occupiedSlots: 4,
    participants: ['ana', 'beto', 'carla', 'dani'].map((player, index) => ({
      player,
      creator: index === 0,
    })),
    rounds: semifinalsAndFinal(),
    ...overrides,
  });
}

function semifinalsAndFinal(): CupRound[] {
  return [
    {
      roundNumber: 1,
      roundName: 'Semifinal',
      bouts: [
        boutOf(1, 0, 'ana', 'beto', { matchId: 'm1', winner: 'ana', status: 'FINISHED' }),
        boutOf(1, 1, 'carla', 'dani', { matchId: 'm2', status: 'PENDING' }),
      ],
    },
    { roundNumber: 2, roundName: 'Final', bouts: [boutOf(2, 0, 'ana', null)] },
  ];
}

/** Copa de 5 recién sorteada: ana y beto juegan, los otros tres pasan directo. */
export function cupWithByes(): CupState {
  const bye = (position: number, player: string) =>
    boutOf(1, position, player, null, { winner: player, status: 'BYE' });
  return playingCup({
    totalSlots: 5,
    occupiedSlots: 5,
    participants: ['ana', 'beto', 'carla', 'dani', 'eva'].map((player, index) => ({
      player,
      creator: index === 0,
    })),
    rounds: [
      {
        roundNumber: 1,
        roundName: 'Cuartos de final',
        bouts: [
          boutOf(1, 0, 'ana', 'beto', { matchId: 'm1', status: 'PENDING' }),
          bye(1, 'carla'),
          bye(2, 'dani'),
          bye(3, 'eva'),
        ],
      },
      {
        roundNumber: 2,
        roundName: 'Semifinal',
        bouts: [
          boutOf(2, 0, null, 'carla'),
          boutOf(2, 1, 'dani', 'eva', { matchId: 'm2', status: 'PENDING' }),
        ],
      },
      { roundNumber: 3, roundName: 'Final', bouts: [boutOf(3, 0, null, null)] },
    ],
  });
}
