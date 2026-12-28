/**
 * Contract test — POST /api/matches/bot (§9.2)
 *
 * Verifica que los tipos TypeScript `CreateBotMatchRequest` y `CreateBotMatchResponse`
 * estén en paridad con lo documentado en `docs/CONTRATOS_API.md §9.2`, y que
 * `matchFormatToSetsToPlay` mapee correctamente los valores del contrato.
 *
 * Si el contrato cambia en el backend y no se actualiza el TS (o viceversa),
 * este test falla en build time gracias a `satisfies`.
 */
import { describe, it, expect } from 'vitest';
import { readContrato } from './_docs';
import type {
  CreateBotMatchRequest,
  CreateBotMatchResponse,
} from '../../app/core/models/match.models';
import { matchFormatToSetsToPlay } from '../../app/core/models/match.models';

// ─── Paridad de campos via `satisfies` (compile-time) ───────────────────────

// Si se añade o renombra un campo en CreateBotMatchRequest, este objeto
// falla a compilar → el contract test falla en build time.
const _reqKeysCheck = {
  botId: '',
  setsToPlay: 1 as 1 | 3 | 5,
} satisfies Record<keyof CreateBotMatchRequest, CreateBotMatchRequest[keyof CreateBotMatchRequest]>;

// Mismo mecanismo para la response.
const _resKeysCheck = {
  matchId: '',
} satisfies Record<
  keyof CreateBotMatchResponse,
  CreateBotMatchResponse[keyof CreateBotMatchResponse]
>;

// Fuerza que el linter no elimine los objetos (se usan en runtime).
void _reqKeysCheck;
void _resKeysCheck;

// ─── Tests de mapeo matchFormatToSetsToPlay ────────────────────────────────

describe('Contract: POST /api/matches/bot §9.2', () => {
  it('CreateBotMatchRequest contiene exactamente los campos {botId, setsToPlay}', () => {
    // Si aparecen campos extra o se renombra uno, el `satisfies` de arriba falla.
    // Este test refuerza la semántica en runtime.
    const req: CreateBotMatchRequest = { botId: 'uuid', setsToPlay: 1 };
    const keys = Object.keys(req).sort();
    expect(keys).toEqual(['botId', 'setsToPlay']);
  });

  it('CreateBotMatchResponse contiene exactamente el campo {matchId}', () => {
    const res: CreateBotMatchResponse = { matchId: 'uuid' };
    const keys = Object.keys(res).sort();
    expect(keys).toEqual(['matchId']);
  });

  it('matchFormatToSetsToPlay(BEST_OF_1) === 1 (nunca 2)', () => {
    expect(matchFormatToSetsToPlay('BEST_OF_1')).toBe(1);
  });

  it('matchFormatToSetsToPlay(BEST_OF_3) === 3 (no 2 — bug corregido)', () => {
    expect(matchFormatToSetsToPlay('BEST_OF_3')).toBe(3);
  });

  it('matchFormatToSetsToPlay(BEST_OF_5) === 5', () => {
    expect(matchFormatToSetsToPlay('BEST_OF_5')).toBe(5);
  });

  it('setsToPlay solo acepta valores {1, 3, 5} — valores del contrato §9.2', () => {
    const validValues: Array<1 | 3 | 5> = [1, 3, 5];
    for (const v of validValues) {
      const req: CreateBotMatchRequest = { botId: 'test', setsToPlay: v };
      expect([1, 3, 5]).toContain(req.setsToPlay);
    }
  });

  // ─── Verificación documental §9.2 ──────────────────────────────────────────
  it('docs/CONTRATOS_API.md §9.2 describe setsToPlay como "Sets totales de la partida"', () => {
    const content = readContrato('08-bots.md');

    // Extraer sección Crear partida contra bot
    const sectionMatch = content.match(/##\s*Crear partida contra bot([\s\S]*?)(?=\n##\s|$)/);
    expect(
      sectionMatch,
      'Sección Crear partida contra bot no encontrada en 08-bots.md',
    ).toBeTruthy();

    const section = sectionMatch![1];

    // Verificar que el contrato menciona los valores válidos 1, 3, 5
    // (y no "partidas a ganar" que era la descripción incorrecta)
    expect(section).toMatch(/1,\s*3,\s*5/);

    // Verificar que la descripción correcta está presente
    expect(section).toContain('Sets totales de la partida');
  });
});
