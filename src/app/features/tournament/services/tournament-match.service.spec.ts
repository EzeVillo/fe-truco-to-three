import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PresenceCoordinatorService } from '../../../core/services/presence-coordinator.service';
import { CupsApiService } from '../../cup/services/cups-api.service';
import { playingCup } from '../../cup/testing/cup.fixtures';
import { LeaguesApiService } from '../../league/services/leagues-api.service';
import { playingLeague } from '../../league/testing/league.fixtures';
import { TournamentMatchService } from './tournament-match.service';

describe('TournamentMatchService', () => {
  const presence = signal<unknown>(null);
  const getLeague = vi.fn();
  const getCup = vi.fn();
  const league = { type: 'LEAGUE', id: 'l1' };
  const cup = { type: 'CUP', id: 'c1' };
  let service: TournamentMatchService;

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
    getCup.mockReset().mockReturnValue(of(playingCup()));
    TestBed.configureTestingModule({
      providers: [
        { provide: PresenceCoordinatorService, useValue: { presence } },
        { provide: LeaguesApiService, useValue: { getLeague } },
        { provide: CupsApiService, useValue: { getCup } },
      ],
    });
    service = TestBed.inject(TournamentMatchService);
  });

  it('reconoce la partida de la liga y la recuerda cuando la liga ya terminó', () => {
    playing('m2');
    expect(service.tournamentOf('m2')).toEqual(league);
    playing(null, null);
    expect(service.tournamentOf('m2')).toEqual(league);
  });

  it('una partida que no está en las fechas no es de la liga', () => {
    playing('contra-un-bot');
    expect(service.tournamentOf('contra-un-bot')).toBeNull();
  });

  it('con la liga sin empezar no consulta nada', () => {
    playing('m2', 'WAITING_FOR_PLAYERS');
    expect(service.tournamentOf('m2')).toBeNull();
    expect(getLeague).not.toHaveBeenCalled();
  });

  it('de una partida ajena que se va a mirar averigua si es de la liga en curso', () => {
    playing(null);
    expect(service.tournamentOf('m2')).toBeNull();
    service.track('m2');
    service.track('de-un-amigo');
    expect(service.tournamentOf('m2')).toEqual(league);
    expect(service.tournamentOf('de-un-amigo')).toBeNull();
  });

  it('sin una liga en juego, mirar una partida no consulta nada', () => {
    playing(null, null);
    service.track('m2');
    expect(service.tournamentOf('m2')).toBeNull();
    expect(getLeague).not.toHaveBeenCalled();
  });

  it('consulta una sola vez por partida, pero reintenta si falló', () => {
    getLeague.mockReturnValueOnce(throwError(() => new Error('red')));
    playing('m2');
    expect(service.tournamentOf('m2')).toEqual(league);
    playing('m2');
    playing('m2');
    expect(getLeague).toHaveBeenCalledTimes(2);
  });

  describe('copa', () => {
    const inCup = (matchId: string, withLeague = false) => {
      presence.set({
        match: { id: matchId, status: 'READY' },
        league: withLeague ? { id: 'l1', status: 'IN_PROGRESS' } : null,
        cup: { id: 'c1', status: 'IN_PROGRESS' },
      });
      TestBed.tick();
    };

    it('reconoce la partida de la copa y descarta una suelta', () => {
      inCup('m2');
      expect(service.tournamentOf('m2')).toEqual(cup);
      inCup('contra-un-bot');
      expect(service.tournamentOf('contra-un-bot')).toBeNull();
      expect(getLeague).not.toHaveBeenCalled();
    });

    // Quien quedó afuera sigue figurando en la copa y puede sumarse a una liga.
    it('con una liga y una copa a la vez, encuentra de cuál es la partida', () => {
      getLeague.mockReturnValue(of(playingLeague({ matchdays: [] })));
      inCup('m2', true);
      expect(service.tournamentOf('m2')).toEqual(cup);
    });

    it('si una de las dos no responde, no la descarta y reintenta', () => {
      getLeague.mockReturnValueOnce(throwError(() => new Error('red')));
      inCup('de-la-liga', true);
      expect(service.tournamentOf('de-la-liga')).toEqual(league);
      inCup('de-la-liga', true);
      expect(service.tournamentOf('de-la-liga')).toBeNull();
      expect(getLeague).toHaveBeenCalledTimes(2);
    });
  });
});
