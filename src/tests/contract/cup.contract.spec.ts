/**
 * Contrato de copas: los tipos del front contra docs/contratos/04-copas.md.
 * `satisfies` corta la compilación si cambian los tipos; las comparaciones de
 * claves fallan si cambia el contrato.
 */
import { describe, expect, it } from 'vitest';
import { BOUT_STATUS, TOURNAMENT_STATUS } from '../../app/core/models/enums';
import type {
  CreateCupRequest,
  CreateCupResponse,
  CupEventType,
  CupState,
} from '../../app/features/cup/models/cup.models';
import { readContrato } from './_docs';

const contract = readContrato('04-copas.md');

/** Bloques ```json de una sección `## título`. */
function examplesOf(section: string): Record<string, unknown>[] {
  const start = contract.indexOf(`## ${section}`);
  expect(start, `sección «${section}»`).toBeGreaterThan(-1);
  const end = contract.indexOf('\n## ', start + 1);
  const text = contract.slice(start, end === -1 ? undefined : end);
  return [...text.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((match) => JSON.parse(match[1]));
}

const keys = (value: unknown): string[] => Object.keys(value as object).sort();

const request = {
  numberOfPlayers: 4,
  setsToPlay: 3,
  visibility: 'PRIVATE',
} satisfies CreateCupRequest;

const response = {
  cupId: '',
  joinCode: '',
  visibility: 'PRIVATE',
} satisfies CreateCupResponse;

const state = {
  cupId: '',
  status: 'IN_PROGRESS',
  host: '',
  totalSlots: 4,
  occupiedSlots: 4,
  canStart: false,
  participants: [{ player: '', creator: true }],
  rounds: [
    {
      roundNumber: 1,
      roundName: '',
      bouts: [
        {
          boutId: '',
          roundNumber: 1,
          bracketPosition: 0,
          playerOne: '',
          playerTwo: null,
          matchId: null,
          winner: null,
          status: 'BYE',
        },
      ],
    },
  ],
  champion: null,
  visibility: 'PRIVATE',
  joinCode: '',
  lobbyTimeoutDeadline: null,
} satisfies CupState;

const EVENTS = {
  CUP_PLAYER_JOINED: true,
  CUP_PLAYER_LEFT: true,
  CUP_CANCELLED: true,
  CUP_STARTED: true,
  CUP_BOUT_ACTIVATED: true,
  CUP_MATCH_ACTIVATED: true,
  CUP_ADVANCED: true,
  CUP_PLAYER_FORFEITED: true,
  CUP_FINISHED: true,
} satisfies Record<CupEventType, true>;

describe('Contrato: copas', () => {
  it('crear copa: pedido y respuesta', () => {
    const [docRequest, docResponse] = examplesOf('Crear copa');
    expect(keys(docRequest)).toEqual(keys(request));
    expect(keys(docResponse)).toEqual(keys(response));
  });

  it('estado de copa: mismas claves en cada nivel', () => {
    const [doc] = examplesOf('Obtener estado de copa') as unknown as CupState[];
    expect(keys(doc)).toEqual(keys(state));
    expect(keys(doc.participants[0])).toEqual(keys(state.participants[0]));
    expect(keys(doc.rounds[0])).toEqual(keys(state.rounds[0]));
    expect(keys(doc.rounds[0].bouts[0])).toEqual(keys(state.rounds[0].bouts[0]));
  });

  it('listado público: cada copa trae los datos de la tarjeta y el enlace para sumarse', () => {
    const [doc] = examplesOf('Listar copas publicas') as unknown as {
      items: Record<string, unknown>[];
    }[];
    expect(keys(doc.items[0])).toEqual(
      ['cupId', 'host', 'setsToPlay', 'totalSlots', 'occupiedSlots', 'status', '_links'].sort(),
    );
    expect(doc.items[0]).toHaveProperty('_links.join.href');
  });

  it('documenta todos los estados y eventos que usa el front', () => {
    for (const value of [
      ...Object.values(TOURNAMENT_STATUS),
      ...Object.values(BOUT_STATUS),
      ...Object.keys(EVENTS),
      'PUBLIC_CUP_LOBBY_UPSERT',
      'PUBLIC_CUP_LOBBY_REMOVED',
    ]) {
      expect(contract, value).toContain(value);
    }
  });
});
