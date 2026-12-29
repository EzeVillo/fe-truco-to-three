import { describe, expect, it } from 'vitest';
import { playingLeague } from '../testing/league.fixtures';
import { joinNames, leagueNameOf, standingRows, viewerTurn } from './league-view';

describe('Vista de liga', () => {
  it('ordena la tabla por victorias y desempata por orden de llegada, compartiendo puesto', () => {
    expect(standingRows(playingLeague(), 'beto')).toEqual([
      { position: 1, player: 'ana', played: 1, wins: 1, isViewer: false },
      { position: 2, player: 'beto', played: 1, wins: 0, isViewer: true },
      { position: 2, player: 'carla', played: 0, wins: 0, isViewer: false },
    ]);
  });

  it('tras un empate, el puesto siguiente cuenta a los empatados', () => {
    const league = playingLeague({
      standings: [
        { player: 'carla', wins: 0 },
        { player: 'beto', wins: 1 },
        { player: 'ana', wins: 1 },
      ],
    });
    expect(standingRows(league, null).map((row) => row.position)).toEqual([1, 1, 3]);
  });

  it('dice qué le toca a cada jugador', () => {
    const league = playingLeague();
    expect(viewerTurn(league, 'ana')).toEqual({ kind: 'play', matchId: 'm2', rival: 'carla' });
    expect(viewerTurn(league, 'beto')).toEqual({ kind: 'wait', rival: 'carla' });
    expect(viewerTurn(playingLeague({ matchdays: league.matchdays.slice(0, 1) }), 'beto')).toEqual({
      kind: 'done',
    });
  });

  it('nombra a los invitados como los nombra el backend', () => {
    expect(leagueNameOf('ana', 'x')).toBe('ana');
    expect(leagueNameOf(null, '12345678-abcd')).toBe('Invitado-12345678');
    expect(leagueNameOf(null, null)).toBeNull();
  });

  it('enumera nombres en castellano', () => {
    expect(joinNames(['ana'])).toBe('ana');
    expect(joinNames(['ana', 'beto'])).toBe('ana y beto');
    expect(joinNames(['ana', 'beto', 'inés'])).toBe('ana, beto e inés');
    expect(joinNames(['ana', 'hielo'])).toBe('ana y hielo');
  });
});
