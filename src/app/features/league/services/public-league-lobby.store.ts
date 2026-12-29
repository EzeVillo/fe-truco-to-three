// Lobby de ligas públicas: el motor genérico PublicLobbyStore<T> alimentado por
// GET /api/leagues/public y los deltas de /topic/public-league-lobby.

import { DestroyRef, Injectable, inject } from '@angular/core';
import { filter, map } from 'rxjs';
import type { Observable, Subscription } from 'rxjs';
import { WebSocketService } from '../../../core/services/websocket.service';
import { PublicLobbyStore } from '../../../shared/public-lobby/public-lobby-store';
import type { PublicLobbyDelta } from '../../../shared/public-lobby/public-lobby.types';
import type { PublicLeagueLobbyEvent, PublicLeagueLobbyItem } from '../models/league.models';
import { LeaguesApiService } from './leagues-api.service';

const PUBLIC_LEAGUE_LOBBY_TOPIC = '/topic/public-league-lobby';

type LeagueDelta = PublicLobbyDelta<PublicLeagueLobbyItem>;

/** Mapea un evento del topic al delta genérico; null si el evento no aplica. */
function toDelta(event: PublicLeagueLobbyEvent): LeagueDelta | null {
  if (event.eventType === 'PUBLIC_LEAGUE_LOBBY_UPSERT') {
    return { kind: 'upsert', item: event.payload.lobby };
  }
  if (event.eventType === 'PUBLIC_LEAGUE_LOBBY_REMOVED') {
    return { kind: 'removed', id: event.payload.id };
  }
  return null;
}

@Injectable()
export class PublicLeagueLobbyStore {
  private readonly api = inject(LeaguesApiService);
  private readonly webSocket = inject(WebSocketService);

  private readonly deltas$: Observable<LeagueDelta> = this.webSocket
    .subscribe<PublicLeagueLobbyEvent>(PUBLIC_LEAGUE_LOBBY_TOPIC)
    .pipe(
      map((event) => toDelta(event)),
      filter((delta): delta is LeagueDelta => delta !== null),
    );

  private readonly engine = new PublicLobbyStore<PublicLeagueLobbyItem>({
    idOf: (item) => item.leagueId,
    loadPage: (cursor) => this.api.listPublicLeagues(cursor),
    deltas$: this.deltas$,
  });

  private connectionSub: Subscription | null = null;

  readonly items = this.engine.items;
  readonly status = this.engine.status;
  readonly error = this.engine.error;
  readonly hasMore = this.engine.hasMore;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start(): void {
    // Los deltas emitidos con el socket caído no se reenvían: al reconectar se
    // vuelve a pedir la primera página. Si ya estaba abierto, la próxima conexión
    // ya es una reconexión.
    let sawConnection = this.webSocket.isConnected;
    this.connectionSub?.unsubscribe();
    this.connectionSub = this.webSocket.connected.subscribe((isConnected) => {
      if (!isConnected) {
        return;
      }
      if (sawConnection) {
        this.engine.reload();
      }
      sawConnection = true;
    });
    this.webSocket.connect();
    this.engine.start();
  }

  loadMore(): void {
    this.engine.loadMore();
  }

  retry(): void {
    this.engine.retry();
  }

  private stop(): void {
    this.connectionSub?.unsubscribe();
    this.connectionSub = null;
    this.engine.stop();
  }
}
