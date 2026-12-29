import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PresenceCoordinatorService } from '../../../core/services/presence-coordinator.service';
import { playingLeague } from '../testing/league.fixtures';
import { LeagueMatchService } from './league-match.service';
import { LeaguesApiService } from './leagues-api.service';

describe('LeagueMatchService', () => {
  const presence = signal<unknown>(null);
  const getLeague = vi.fn();
  let service: LeagueMatchService;

  const playing = (matchId: string | null, status: string | null = 'IN_PROGRESS') => {
    presence.set({
      match: matchId ? { id: matchId, status: 'READY' } : null,
      league: status ? { id: 'l1', status, currentMatchId: matchId } : null,
    });
    TestBed.tick();
  };

  beforeEach(() => {
    presence.set(null);
    getLeague.mockReset().mockReturnValue(of(playingLeague()));
    TestBed.configureTestingModule({
      providers: [
        { provide: PresenceCoordinatorService, useValue: { presence } },
        { provide: LeaguesApiService, useValue: { getLeague } },
      ],
    });
    service = TestBed.inject(LeagueMatchService);
  });

  it('reconoce la partida de la liga y la recuerda cuando la liga ya terminó', () => {
    playing('m2');
    expect(service.leagueIdOf('m2')).toBe('l1');
    playing(null, null);
    expect(service.leagueIdOf('m2')).toBe('l1');
  });

  it('una partida que no está en las fechas no es de la liga', () => {
    playing('contra-un-bot');
    expect(service.leagueIdOf('contra-un-bot')).toBeNull();
  });

  it('con la liga sin empezar no consulta nada', () => {
    playing('m2', 'WAITING_FOR_PLAYERS');
    expect(service.leagueIdOf('m2')).toBeNull();
    expect(getLeague).not.toHaveBeenCalled();
  });

  it('de una partida ajena que se va a mirar averigua si es de la liga en curso', () => {
    playing(null);
    expect(service.leagueIdOf('m2')).toBeNull();
    service.track('m2');
    service.track('de-un-amigo');
    expect(service.leagueIdOf('m2')).toBe('l1');
    expect(service.leagueIdOf('de-un-amigo')).toBeNull();
  });

  it('sin una liga en juego, mirar una partida no consulta nada', () => {
    playing(null, null);
    service.track('m2');
    expect(service.leagueIdOf('m2')).toBeNull();
    expect(getLeague).not.toHaveBeenCalled();
  });

  it('consulta una sola vez por partida, pero reintenta si falló', () => {
    getLeague.mockReturnValueOnce(throwError(() => new Error('red')));
    playing('m2');
    expect(service.leagueIdOf('m2')).toBe('l1');
    playing('m2');
    playing('m2');
    expect(getLeague).toHaveBeenCalledTimes(2);
  });
});
