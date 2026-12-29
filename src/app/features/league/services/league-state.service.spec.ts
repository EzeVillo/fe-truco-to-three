import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { LeagueEventType, LeagueState, LeagueWsEvent } from '../models/league.models';
import { leagueOf, playingLeague } from '../testing/league.fixtures';
import { LeagueStateService } from './league-state.service';
import { LeaguesApiService } from './leagues-api.service';

describe('LeagueStateService', () => {
  const getLeague = vi.fn();
  let events$: Subject<LeagueWsEvent>;
  let connected$: Subject<boolean>;
  let service: LeagueStateService;

  const emit = (eventType: LeagueEventType, leagueId = 'l1') =>
    events$.next({ leagueId, eventType, timestamp: 1, payload: {} });
  const fail = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  beforeEach(() => {
    events$ = new Subject();
    connected$ = new Subject();
    getLeague.mockReset().mockReturnValue(of(leagueOf()));
    TestBed.configureTestingModule({
      providers: [
        LeagueStateService,
        { provide: LeaguesApiService, useValue: { getLeague } },
        {
          provide: WebSocketService,
          useValue: {
            isConnected: true,
            connect: vi.fn(),
            connected: connected$,
            subscribe: () => events$,
          },
        },
      ],
    });
    service = TestBed.inject(LeagueStateService);
  });

  it('ante un evento de la liga vuelve a pedir el estado, sin volver a mostrar la carga', () => {
    service.start('l1');
    const pending = new Subject<LeagueState>();
    getLeague.mockReturnValue(pending);

    emit('LEAGUE_STARTED');
    expect(service.loading()).toBe(false);
    expect(service.state()?.status).toBe('WAITING_FOR_PLAYERS');

    pending.next(playingLeague());
    expect(service.state()?.status).toBe('IN_PROGRESS');
  });

  it('ignora los eventos de otra liga', () => {
    service.start('l1');
    emit('LEAGUE_CANCELLED', 'otra');
    emit('LEAGUE_ADVANCED', 'otra');
    expect(getLeague).toHaveBeenCalledTimes(1);
    expect(service.cancelled()).toBe(false);
  });

  it('una respuesta que llega tarde no revive una liga cancelada', () => {
    const pending = new Subject<LeagueState>();
    getLeague.mockReturnValue(pending);
    service.start('l1');
    emit('LEAGUE_CANCELLED');
    pending.next(leagueOf());

    expect(service.cancelled()).toBe(true);
    expect(service.state()).toBeNull();
  });

  it('al reconectar vuelve a pedir el estado', () => {
    service.start('l1');
    connected$.next(false);
    connected$.next(true);
    expect(getLeague).toHaveBeenCalledTimes(2);
  });

  it('si se canceló con el socket caído, lo descubre al reconectar (422)', () => {
    service.start('l1');
    getLeague.mockReturnValue(fail(422));
    connected$.next(true);
    expect(service.cancelled()).toBe(true);
  });

  it('un refresco fallido no borra lo que ya se ve', () => {
    service.start('l1');
    getLeague.mockReturnValue(fail(0));
    emit('LEAGUE_ADVANCED');
    expect(service.state()).not.toBeNull();
    expect(service.error()).toBeNull();

    getLeague.mockReturnValue(of(playingLeague()));
    emit('LEAGUE_ADVANCED');
    expect(service.state()?.status).toBe('IN_PROGRESS');
  });

  it('expone el error de la primera carga y permite reintentar', () => {
    getLeague.mockReturnValue(fail(404));
    service.start('l1');
    expect(service.error()).toBeInstanceOf(HttpErrorResponse);

    getLeague.mockReturnValue(of(leagueOf()));
    service.load();
    expect(service.error()).toBeNull();
    expect(service.state()?.leagueId).toBe('l1');
  });
});
