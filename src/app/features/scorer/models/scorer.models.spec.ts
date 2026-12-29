import { addPoint, canAddPoint, resolveSet, subtractPoint, type Score } from './scorer.models';

function score(us: number, them: number, usSets = 0, themSets = 0): Score {
  return { us: { points: us, sets: usSets }, them: { points: them, sets: themSets } };
}

describe('reglas del anotador', () => {
  it('suma de a un punto al lado tocado', () => {
    expect(addPoint(score(1, 2), 'us')).toEqual(score(2, 2));
  });

  it('resta de a un punto al lado tocado, sin bajar de cero', () => {
    expect(subtractPoint(score(2, 1), 'us')).toEqual(score(1, 1));
    expect(subtractPoint(score(0, 1), 'us')).toEqual(score(0, 1));
  });

  it('con 3 justos gana el set', () => {
    expect(resolveSet(score(3, 2), 'BEST_OF_3')).toEqual({
      winner: 'us',
      busted: null,
      sets: { us: 1, them: 0 },
      matchFinished: false,
    });
  });

  it('al pasarse de 3 el set es del rival', () => {
    expect(resolveSet(score(4, 0), 'BEST_OF_3')).toEqual({
      winner: 'them',
      busted: 'us',
      sets: { us: 0, them: 1 },
      matchFinished: false,
    });
  });

  it('con menos de 3 el set sigue', () => {
    expect(resolveSet(score(2, 2), 'BEST_OF_3')).toBeNull();
  });

  it('con un lado en 3 sólo ese lado puede seguir sumando', () => {
    expect(canAddPoint(score(3, 2), 'us')).toBe(true);
    expect(canAddPoint(score(3, 2), 'them')).toBe(false);
  });

  it('con un lado quemado no suma nadie', () => {
    const busted = score(4, 1);
    expect(addPoint(busted, 'us')).toBe(busted);
    expect(addPoint(busted, 'them')).toBe(busted);
  });

  it.each([
    ['BEST_OF_1', 0],
    ['BEST_OF_3', 1],
    ['BEST_OF_5', 2],
  ] as const)('%s termina al ganar un set teniendo %i', (format, previousSets) => {
    expect(resolveSet(score(3, 0, previousSets), format)?.matchFinished).toBe(true);
    if (previousSets > 0) {
      expect(resolveSet(score(3, 0, previousSets - 1), format)?.matchFinished).toBe(false);
    }
  });
});
