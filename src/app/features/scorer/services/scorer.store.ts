import { Injectable, computed, signal } from '@angular/core';
import { MATCH_FORMAT_LABELS, type MatchFormat } from '../../../core/models/match.models';
import {
  EMPTY_SCORE,
  addPoint,
  resolveSet,
  subtractPoint,
  type Score,
  type Side,
} from '../models/scorer.models';

const STORAGE_KEY = 't3.scorer';

interface ScorerGame {
  format: MatchFormat;
  score: Score;
}

/**
 * Partida del anotador. Vive sólo en el dispositivo: se guarda en localStorage para
 * que recargar o bloquear el celular a mitad de la partida no borre los puntos.
 */
@Injectable({ providedIn: 'root' })
export class ScorerStore {
  private readonly game = signal<ScorerGame | null>(readGame());

  readonly started = computed(() => this.game() !== null);
  readonly format = computed(() => this.game()?.format ?? null);
  readonly score = computed(() => this.game()?.score ?? EMPTY_SCORE);

  /** Set cerrado por el puntaje actual, o `null` mientras se sigue jugando. */
  readonly setResult = computed(() => {
    const game = this.game();
    return game ? resolveSet(game.score, game.format) : null;
  });

  start(format: MatchFormat): void {
    this.save({ format, score: EMPTY_SCORE });
  }

  addPoint(side: Side): void {
    this.changeScore((score) => addPoint(score, side));
  }

  subtractPoint(side: Side): void {
    this.changeScore((score) => subtractPoint(score, side));
  }

  /** Confirma el set cerrado y arranca el siguiente 0 a 0. */
  nextSet(): void {
    const game = this.game();
    const result = this.setResult();
    if (!game || !result || result.matchFinished) {
      return;
    }
    this.save({
      ...game,
      score: {
        us: { points: 0, sets: result.sets.us },
        them: { points: 0, sets: result.sets.them },
      },
    });
  }

  /** Descarta la partida y vuelve a la elección de sets. */
  reset(): void {
    this.save(null);
  }

  private changeScore(change: (score: Score) => Score): void {
    const game = this.game();
    if (!game) {
      return;
    }
    const score = change(game.score);
    if (score !== game.score) {
      this.save({ ...game, score });
    }
  }

  private save(game: ScorerGame | null): void {
    this.game.set(game);
    try {
      if (game) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // localStorage no disponible: la partida sigue en memoria.
    }
  }
}

function readGame(): ScorerGame | null {
  try {
    const game: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return isGame(game) ? game : null;
  } catch {
    return null;
  }
}

function isGame(value: unknown): value is ScorerGame {
  const game = value as ScorerGame | null;
  return (
    typeof game === 'object' &&
    game !== null &&
    Object.hasOwn(MATCH_FORMAT_LABELS, game.format) &&
    isScore(game.score)
  );
}

function isScore(value: unknown): value is Score {
  const score = value as Score | null;
  return [score?.us, score?.them].every(
    (side) => Number.isInteger(side?.points) && Number.isInteger(side?.sets),
  );
}
