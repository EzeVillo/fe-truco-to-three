import { describe, expect, it } from 'vitest';
import { fixtureOf, playingLeague } from '../testing/league.fixtures';
import { joinNames, standingRows, viewerTurn } from './league-view';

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

  it('distingue a quien perdió por tiempo las que le quedaban de su rival y de quien las jugó', () => {
    const [first] = playingLeague().matchdays;
    const league = playingLeague({
      matchdays: [
        first,
        {
          matchdayNumber: 2,
          fixtures: [
            fixtureOf('beto', 'carla', { matchId: null, winner: 'carla', status: 'FINISHED' }),
          ],
        },
      ],
    });
    expect(viewerTurn(league, 'beto')).toEqual({ kind: 'out' });
    expect(viewerTurn(league, 'carla')).toEqual({ kind: 'done' });
    expect(viewerTurn(league, 'ana')).toEqual({ kind: 'done' });
  });

  it('enumera nombres en castellano', () => {
    expect(joinNames(['ana'])).toBe('ana');
    expect(joinNames(['ana', 'beto'])).toBe('ana y beto');
    expect(joinNames(['ana', 'beto', 'inés'])).toBe('ana, beto e inés');
    expect(joinNames(['ana', 'hielo'])).toBe('ana y hielo');
  });
});
