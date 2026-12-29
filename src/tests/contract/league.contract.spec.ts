/**
 * Contrato de ligas: los tipos del front contra docs/contratos/03-leagues.md.
 * `satisfies` corta la compilación si cambian los tipos; las comparaciones de
 * claves fallan si cambia el contrato.
 */
import { describe, expect, it } from 'vitest';
import { FIXTURE_STATUS, TOURNAMENT_STATUS } from '../../app/core/models/enums';
import type {
  CreateLeagueRequest,
  CreateLeagueResponse,
  LeagueEventType,
  LeagueState,
} from '../../app/features/league/models/league.models';
import { readContrato } from './_docs';

const contract = readContrato('03-leagues.md');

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
} satisfies CreateLeagueRequest;

const response = {
  leagueId: '',
  joinCode: '',
  visibility: 'PRIVATE',
} satisfies CreateLeagueResponse;

const state = {
  leagueId: '',
  status: 'IN_PROGRESS',
  host: '',
  totalSlots: 3,
  occupiedSlots: 3,
  canStart: false,
  participants: [{ player: '', creator: true }],
  standings: [{ player: '', wins: 0 }],
  winners: [],
  matchdays: [
    {
      matchdayNumber: 1,
      fixtures: [
        {
          fixtureId: '',
          matchdayNumber: 1,
          playerOne: '',
          playerTwo: null,
          matchId: null,
          winner: null,
          status: 'LIBRE',
        },
      ],
    },
  ],
  visibility: 'PRIVATE',
  joinCode: '',
  lobbyTimeoutDeadline: null,
} satisfies LeagueState;

const EVENTS = {
  LEAGUE_PLAYER_JOINED: true,
  LEAGUE_PLAYER_LEFT: true,
  LEAGUE_CANCELLED: true,
  LEAGUE_STARTED: true,
  LEAGUE_FIXTURE_ACTIVATED: true,
  LEAGUE_MATCH_ACTIVATED: true,
  LEAGUE_ADVANCED: true,
  LEAGUE_PLAYER_FORFEITED: true,
  LEAGUE_FINISHED: true,
} satisfies Record<LeagueEventType, true>;

describe('Contrato: ligas', () => {
  it('crear liga: pedido y respuesta', () => {
    const [docRequest, docResponse] = examplesOf('Crear liga');
    expect(keys(docRequest)).toEqual(keys(request));
    expect(keys(docResponse)).toEqual(keys(response));
  });

  it('estado de liga: mismas claves en cada nivel', () => {
    const [doc] = examplesOf('Obtener estado de liga') as unknown as LeagueState[];
    expect(keys(doc)).toEqual(keys(state));
    expect(keys(doc.participants[0])).toEqual(keys(state.participants[0]));
    expect(keys(doc.standings[0])).toEqual(keys(state.standings[0]));
    expect(keys(doc.matchdays[0])).toEqual(keys(state.matchdays[0]));
    expect(keys(doc.matchdays[0].fixtures[0])).toEqual(keys(state.matchdays[0].fixtures[0]));
  });

  it('listado público: cada liga trae los datos de la tarjeta y el enlace para sumarse', () => {
    const [doc] = examplesOf('Listar ligas publicas') as unknown as {
      items: Record<string, unknown>[];
    }[];
    expect(keys(doc.items[0])).toEqual(
      ['leagueId', 'host', 'setsToPlay', 'totalSlots', 'occupiedSlots', 'status', '_links'].sort(),
    );
    expect(doc.items[0]).toHaveProperty('_links.join.href');
  });

  it('documenta todos los estados y eventos que usa el front', () => {
    for (const value of [
      ...Object.values(TOURNAMENT_STATUS),
      ...Object.values(FIXTURE_STATUS),
      ...Object.keys(EVENTS),
      'PUBLIC_LEAGUE_LOBBY_UPSERT',
      'PUBLIC_LEAGUE_LOBBY_REMOVED',
    ]) {
      expect(contract, value).toContain(value);
    }
  });
});
