import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ScorerStore } from './scorer.store';

describe('ScorerStore', () => {
  let storage: Record<string, string>;

  beforeEach(() => {
    storage = {};
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => storage[key] ?? null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      storage[key] = value;
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation((key) => {
      delete storage[key];
    });
  });

  afterEach(() => vi.restoreAllMocks());

  /** Simula abrir la app de nuevo: una instancia que lee lo guardado. */
  function reopen(): ScorerStore {
    TestBed.resetTestingModule();
    return TestBed.inject(ScorerStore);
  }

  function add(store: ScorerStore, side: 'us' | 'them', times: number): void {
    for (let i = 0; i < times; i++) {
      store.addPoint(side);
    }
  }

  it('sin partida guardada pide elegir el formato', () => {
    expect(reopen().started()).toBe(false);
  });

  it('al pasar de set suma el set y vuelve los puntos a cero', () => {
    const store = reopen();
    store.start('BEST_OF_3');
    add(store, 'us', 3);
    store.nextSet();
    expect(store.score()).toEqual({ us: { points: 0, sets: 1 }, them: { points: 0, sets: 0 } });
    expect(store.setResult()).toBeNull();
  });

  it('restar saca el fósforo quemado', () => {
    const store = reopen();
    store.start('BEST_OF_3');
    add(store, 'us', 4);
    expect(store.setResult()?.winner).toBe('them');
    store.subtractPoint('us');
    expect(store.setResult()?.winner).toBe('us');
  });

  it('conserva la partida al volver a abrir', () => {
    const store = reopen();
    store.start('BEST_OF_5');
    add(store, 'them', 2);
    const reopened = reopen();
    expect(reopened.format()).toBe('BEST_OF_5');
    expect(reopened.score().them.points).toBe(2);
  });

  it.each(['{mal', '{"format":"BEST_OF_9"}', '{"format":"BEST_OF_3","score":{}}'])(
    'ignora datos guardados inválidos: %s',
    (raw) => {
      storage['t3.scorer'] = raw;
      expect(reopen().started()).toBe(false);
    },
  );
});
