import { describe, expect, it } from 'vitest';
import { cupOf, cupWithByes, playingCup } from '../testing/cup.fixtures';
import { byeCount, roundInSentence, sortedRounds, viewerCupTurn } from './cup-view';

describe('viewerCupTurn', () => {
  it('con la partida lista, dice contra quién y por qué ronda', () => {
    expect(viewerCupTurn(playingCup(), 'dani')).toEqual({
      kind: 'play',
      matchId: 'm2',
      rival: 'carla',
      roundName: 'Semifinal',
    });
  });

  it('quien pasó de ronda espera al ganador del otro cruce', () => {
    expect(viewerCupTurn(playingCup(), 'ana')).toEqual({
      kind: 'wait',
      roundName: 'Final',
      rivals: ['carla', 'dani'],
    });
  });

  it('quien pasó directo espera desde el otro lado del cuadro', () => {
    expect(viewerCupTurn(cupWithByes(), 'carla')).toEqual({
      kind: 'wait',
      roundName: 'Semifinal',
      rivals: ['ana', 'beto'],
    });
  });

  it('dos que pasaron directo juegan entre ellos sin esperar', () => {
    expect(viewerCupTurn(cupWithByes(), 'eva')).toMatchObject({ kind: 'play', rival: 'dani' });
  });

  it('si el otro lado todavía no tiene a sus dos jugadores, no adelanta rivales', () => {
    const cup = cupWithByes();
    cup.rounds[1].bouts[1] = { ...cup.rounds[1].bouts[1], status: 'FINISHED', winner: 'dani' };
    cup.rounds[2].bouts[0].playerTwo = 'dani';
    expect(viewerCupTurn(cup, 'dani')).toEqual({ kind: 'wait', roundName: 'Final', rivals: null });
  });

  it('quien perdió quedó afuera en esa ronda; quien no juega, sin ronda', () => {
    expect(viewerCupTurn(playingCup(), 'beto')).toEqual({ kind: 'out', roundName: 'Semifinal' });
    expect(viewerCupTurn(playingCup(), 'otra')).toEqual({ kind: 'out', roundName: null });
    expect(viewerCupTurn(playingCup(), null)).toEqual({ kind: 'out', roundName: null });
  });
});

it('ordena rondas y cruces según el cuadro, sin tocar el estado', () => {
  const cup = playingCup();
  cup.rounds.reverse();
  cup.rounds[1].bouts.reverse();
  const sorted = sortedRounds(cup);
  expect(sorted.map((round) => round.roundNumber)).toEqual([1, 2]);
  expect(sorted[0].bouts.map((bout) => bout.bracketPosition)).toEqual([0, 1]);
  expect(cup.rounds[0].roundNumber).toBe(2);
  expect(sortedRounds(cupOf())).toEqual([]);
});

it.each([
  [4, 0],
  [5, 3],
  [6, 2],
  [7, 1],
  [8, 0],
])('con %i jugadores pasan directo %i', (players, byes) => {
  expect(byeCount(players)).toBe(byes);
});

it.each([
  ['Final', 'la final'],
  ['Semifinal', 'la semifinal'],
  ['Cuartos de final', 'cuartos de final'],
])('«%s» en una frase es «%s»', (name, expected) => {
  expect(roundInSentence(name)).toBe(expected);
});
