import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { PublicCupLobbyEvent, PublicCupLobbyItem } from '../models/cup.models';
import { CupsApiService } from './cups-api.service';
import { PublicCupLobbyStore } from './public-cup-lobby.store';

function item(cupId: string, occupiedSlots = 1): PublicCupLobbyItem {
  return {
    cupId,
    host: 'ana',
    setsToPlay: 3,
    totalSlots: 4,
    occupiedSlots,
    status: 'WAITING_FOR_PLAYERS',
    joinCode: 'C',
  };
}

describe('PublicCupLobbyStore', () => {
  const list = vi.fn();
  let events$: Subject<PublicCupLobbyEvent>;
  let connected$: Subject<boolean>;
  let ws: { isConnected: boolean };
  let store: PublicCupLobbyStore;

  beforeEach(() => {
    events$ = new Subject();
    connected$ = new Subject();
    list.mockReset().mockReturnValue(of({ items: [item('a')], nextCursor: null }));
    ws = Object.assign(
      { isConnected: false },
      { connect: vi.fn(), connected: connected$, subscribe: () => events$ },
    );
    TestBed.configureTestingModule({
      providers: [
        PublicCupLobbyStore,
        { provide: CupsApiService, useValue: { listPublicCups: list } },
        { provide: WebSocketService, useValue: ws },
      ],
    });
    store = TestBed.inject(PublicCupLobbyStore);
  });

  it('carga la lista y aplica altas, cambios y bajas en vivo', () => {
    store.start();
    expect(store.items().map((i) => i.cupId)).toEqual(['a']);

    const upsert = (lobby: PublicCupLobbyItem) =>
      events$.next({ eventType: 'PUBLIC_CUP_LOBBY_UPSERT', timestamp: 1, payload: { lobby } });
    upsert(item('b'));
    upsert(item('a', 3));
    expect(store.items().map((i) => [i.cupId, i.occupiedSlots])).toEqual([
      ['a', 3],
      ['b', 1],
    ]);

    events$.next({
      eventType: 'PUBLIC_CUP_LOBBY_REMOVED',
      timestamp: 2,
      payload: { id: 'a' },
    });
    expect(store.items().map((i) => i.cupId)).toEqual(['b']);
  });

  it('la primera conexión no recarga; una reconexión sí', () => {
    store.start();
    connected$.next(true);
    expect(list).toHaveBeenCalledTimes(1);
    connected$.next(false);
    connected$.next(true);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('si el socket ya estaba abierto al entrar, la próxima conexión ya es reconexión', () => {
    ws.isConnected = true;
    store.start();
    connected$.next(true);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
