import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { PublicLeagueLobbyEvent, PublicLeagueLobbyItem } from '../models/league.models';
import { LeaguesApiService } from './leagues-api.service';
import { PublicLeagueLobbyStore } from './public-league-lobby.store';

function item(leagueId: string, occupiedSlots = 1): PublicLeagueLobbyItem {
  return {
    leagueId,
    host: 'ana',
    setsToPlay: 3,
    totalSlots: 4,
    occupiedSlots,
    status: 'WAITING_FOR_PLAYERS',
    joinCode: 'C',
  };
}

describe('PublicLeagueLobbyStore', () => {
  const list = vi.fn();
  let events$: Subject<PublicLeagueLobbyEvent>;
  let connected$: Subject<boolean>;
  let ws: { isConnected: boolean };
  let store: PublicLeagueLobbyStore;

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
        PublicLeagueLobbyStore,
        { provide: LeaguesApiService, useValue: { listPublicLeagues: list } },
        { provide: WebSocketService, useValue: ws },
      ],
    });
    store = TestBed.inject(PublicLeagueLobbyStore);
  });

  it('carga la lista y aplica altas, cambios y bajas en vivo', () => {
    store.start();
    expect(store.items().map((i) => i.leagueId)).toEqual(['a']);

    const upsert = (lobby: PublicLeagueLobbyItem) =>
      events$.next({ eventType: 'PUBLIC_LEAGUE_LOBBY_UPSERT', timestamp: 1, payload: { lobby } });
    upsert(item('b'));
    upsert(item('a', 3));
    expect(store.items().map((i) => [i.leagueId, i.occupiedSlots])).toEqual([
      ['a', 3],
      ['b', 1],
    ]);

    events$.next({
      eventType: 'PUBLIC_LEAGUE_LOBBY_REMOVED',
      timestamp: 2,
      payload: { id: 'a' },
    });
    expect(store.items().map((i) => i.leagueId)).toEqual(['b']);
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
