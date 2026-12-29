import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import type { Subscription } from 'rxjs';
import { LEAGUE_STATUS } from '../../../core/models/enums';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { LeagueState, LeagueWsEvent } from '../models/league.models';
import { LeaguesApiService } from './leagues-api.service';

const LEAGUE_QUEUE = '/user/queue/league';

/**
 * Estado de una liga en pantalla. Ante cualquier evento de la liga vuelve a pedir
 * el estado por REST en vez de parchearlo: los eventos traen cambios parciales y
 * el servidor ya calcula tabla, fechas y campeones.
 */
@Injectable()
export class LeagueStateService {
  private readonly api = inject(LeaguesApiService);
  private readonly webSocket = inject(WebSocketService);

  private readonly _state = signal<LeagueState | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<unknown>(null);
  private readonly _cancelled = signal(false);

  readonly state = this._state.asReadonly();
  /** Sólo la primera carga: los refrescos en vivo no tapan lo que ya se ve. */
  readonly loading = this._loading.asReadonly();
  /** Error de la carga inicial; null si no hubo. */
  readonly error = this._error.asReadonly();
  readonly cancelled = this._cancelled.asReadonly();

  private readonly reload$ = new Subject<string>();
  private leagueId: string | null = null;
  private liveSubs: Subscription[] = [];

  constructor() {
    const reloadSub = this.reload$
      .pipe(
        switchMap((id) =>
          this.api.getLeague(id).pipe(
            catchError((error: unknown) => {
              this.onLoadError(error);
              return EMPTY;
            }),
          ),
        ),
      )
      .subscribe((state) => this.onLoaded(state));

    inject(DestroyRef).onDestroy(() => {
      reloadSub.unsubscribe();
      this.stopLive();
    });
  }

  start(leagueId: string): void {
    this.stopLive();
    this.leagueId = leagueId;
    this._state.set(null);
    this._cancelled.set(false);

    // Primero la suscripción: un evento que llegue durante el GET fuerza otro GET.
    this.webSocket.connect();
    this.liveSubs.push(
      this.webSocket
        .subscribe<LeagueWsEvent>(LEAGUE_QUEUE)
        .subscribe((event) => this.onEvent(event)),
    );
    this.watchReconnections();
    this.load();
  }

  /** Carga inicial o reintento tras un error. */
  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.refresh();
  }

  refresh(): void {
    if (this.leagueId !== null && !this._cancelled()) {
      this.reload$.next(this.leagueId);
    }
  }

  private onEvent(event: LeagueWsEvent): void {
    // La cola es por usuario: pueden llegar eventos rezagados de otra liga.
    if (event.leagueId !== this.leagueId) {
      return;
    }
    if (event.eventType === 'LEAGUE_CANCELLED') {
      this.markCancelled();
      return;
    }
    this.refresh();
  }

  private onLoaded(state: LeagueState): void {
    this._loading.set(false);
    this._error.set(null);
    if (state.status === LEAGUE_STATUS.CANCELLED) {
      this.markCancelled();
      return;
    }
    // Un GET en vuelo no puede revivir una liga ya cancelada por evento.
    if (!this._cancelled()) {
      this._state.set(state);
    }
  }

  private onLoadError(error: unknown): void {
    this._loading.set(false);
    const previous = this._state();
    if (previous === null) {
      this._error.set(error);
      return;
    }
    // Al cancelarse, la liga queda sin participantes y el GET responde 422. Si el
    // evento se perdió con el socket caído, así es como nos enteramos.
    const gone = error instanceof HttpErrorResponse && [404, 422].includes(error.status);
    if (gone && isWaiting(previous)) {
      this.markCancelled();
    }
  }

  private markCancelled(): void {
    this._loading.set(false);
    this._cancelled.set(true);
  }

  private watchReconnections(): void {
    let sawConnection = this.webSocket.isConnected;
    this.liveSubs.push(
      this.webSocket.connected.subscribe((isConnected) => {
        if (!isConnected) {
          return;
        }
        if (sawConnection) {
          this.refresh();
        }
        sawConnection = true;
      }),
    );
  }

  private stopLive(): void {
    this.liveSubs.forEach((sub) => sub.unsubscribe());
    this.liveSubs = [];
  }
}

function isWaiting(state: LeagueState): boolean {
  return (
    state.status === LEAGUE_STATUS.WAITING_FOR_PLAYERS ||
    state.status === LEAGUE_STATUS.WAITING_FOR_START
  );
}
