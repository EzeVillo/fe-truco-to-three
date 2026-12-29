import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { CupEventType, CupState, CupWsEvent } from '../models/cup.models';
import { cupOf, playingCup } from '../testing/cup.fixtures';
import { CupStateService } from './cup-state.service';
import { CupsApiService } from './cups-api.service';

describe('CupStateService', () => {
  const getCup = vi.fn();
  let events$: Subject<CupWsEvent>;
  let connected$: Subject<boolean>;
  let service: CupStateService;

  const emit = (eventType: CupEventType, cupId = 'c1') =>
    events$.next({ cupId, eventType, timestamp: 1, payload: {} });
  const fail = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  beforeEach(() => {
    events$ = new Subject();
    connected$ = new Subject();
    getCup.mockReset().mockReturnValue(of(cupOf()));
    TestBed.configureTestingModule({
      providers: [
        CupStateService,
        { provide: CupsApiService, useValue: { getCup } },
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
    service = TestBed.inject(CupStateService);
  });

  it('ante un evento de la copa vuelve a pedir el estado, sin volver a mostrar la carga', () => {
    service.start('c1');
    const pending = new Subject<CupState>();
    getCup.mockReturnValue(pending);

    emit('CUP_STARTED');
    expect(service.loading()).toBe(false);
    expect(service.state()?.status).toBe('WAITING_FOR_PLAYERS');

    pending.next(playingCup());
    expect(service.state()?.status).toBe('IN_PROGRESS');
  });

  it('ignora los eventos de otra copa', () => {
    service.start('c1');
    emit('CUP_CANCELLED', 'otra');
    emit('CUP_ADVANCED', 'otra');
    expect(getCup).toHaveBeenCalledTimes(1);
    expect(service.cancelled()).toBe(false);
  });

  it('una respuesta que llega tarde no revive una copa cancelada', () => {
    const pending = new Subject<CupState>();
    getCup.mockReturnValue(pending);
    service.start('c1');
    emit('CUP_CANCELLED');
    pending.next(cupOf());

    expect(service.cancelled()).toBe(true);
    expect(service.state()).toBeNull();
  });

  it('al reconectar vuelve a pedir el estado', () => {
    service.start('c1');
    connected$.next(false);
    connected$.next(true);
    expect(getCup).toHaveBeenCalledTimes(2);
  });

  it('si se canceló con el socket caído, lo descubre al reconectar (422)', () => {
    service.start('c1');
    getCup.mockReturnValue(fail(422));
    connected$.next(true);
    expect(service.cancelled()).toBe(true);
  });

  it('un refresco fallido no borra lo que ya se ve', () => {
    service.start('c1');
    getCup.mockReturnValue(fail(0));
    emit('CUP_ADVANCED');
    expect(service.state()).not.toBeNull();
    expect(service.error()).toBeNull();

    getCup.mockReturnValue(of(playingCup()));
    emit('CUP_ADVANCED');
    expect(service.state()?.status).toBe('IN_PROGRESS');
  });

  it('expone el error de la primera carga y permite reintentar', () => {
    getCup.mockReturnValue(fail(404));
    service.start('c1');
    expect(service.error()).toBeInstanceOf(HttpErrorResponse);

    getCup.mockReturnValue(of(cupOf()));
    service.load();
    expect(service.error()).toBeNull();
    expect(service.state()?.cupId).toBe('c1');
  });
});
