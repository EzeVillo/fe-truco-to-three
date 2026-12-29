import { DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import type { Observable, Subscription } from 'rxjs';
import { TOURNAMENT_STATUS, type TournamentStatus } from '../../../core/models/enums';
import { WebSocketService } from '../../../core/services/websocket.service';

/** Qué significa un evento de la cola para el torneo en pantalla. */
export interface TournamentEvent {
  tournamentId: string;
  cancelled: boolean;
}

/**
 * Estado de una liga o copa en pantalla. Ante cualquier evento vuelve a pedir el estado
 * por REST en vez de parchearlo: los eventos traen cambios parciales y el servidor ya
 * calcula tabla, cruces y ganadores.
 */
export abstract class TournamentStateService<TState extends { status: TournamentStatus }, TEvent> {
  private readonly webSocket = inject(WebSocketService);

  private readonly _state = signal<TState | null>(null);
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
  private tournamentId: string | null = null;
  private liveSubs: Subscription[] = [];

  /** Cola STOMP del usuario con los eventos de este tipo de torneo. */
  protected abstract readonly queue: string;
  protected abstract fetch(id: string): Observable<TState>;
  protected abstract readEvent(event: TEvent): TournamentEvent;

  constructor() {
    const reloadSub = this.reload$
      .pipe(
        switchMap((id) =>
          this.fetch(id).pipe(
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

  start(tournamentId: string): void {
    this.stopLive();
    this.tournamentId = tournamentId;
    this._state.set(null);
    this._cancelled.set(false);

    // Primero la suscripción: un evento que llegue durante el GET fuerza otro GET.
    this.webSocket.connect();
    this.liveSubs.push(
      this.webSocket.subscribe<TEvent>(this.queue).subscribe((event) => this.onEvent(event)),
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
    if (this.tournamentId !== null && !this._cancelled()) {
      this.reload$.next(this.tournamentId);
    }
  }

  private onEvent(event: TEvent): void {
    const { tournamentId, cancelled } = this.readEvent(event);
    // La cola es por usuario: pueden llegar eventos rezagados de otro torneo.
    if (tournamentId !== this.tournamentId) {
      return;
    }
    if (cancelled) {
      this.markCancelled();
      return;
    }
    this.refresh();
  }

  private onLoaded(state: TState): void {
    this._loading.set(false);
    this._error.set(null);
    if (state.status === TOURNAMENT_STATUS.CANCELLED) {
      this.markCancelled();
      return;
    }
    // Un GET en vuelo no puede revivir un torneo ya cancelado por evento.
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
    // Al cancelarse, el torneo queda sin participantes y el GET responde 422. Si el
    // evento se perdió con el socket caído, así es como nos enteramos.
    const gone = error instanceof HttpErrorResponse && [404, 422].includes(error.status);
    if (gone && isWaiting(previous.status)) {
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

function isWaiting(status: TournamentStatus): boolean {
  return (
    status === TOURNAMENT_STATUS.WAITING_FOR_PLAYERS ||
    status === TOURNAMENT_STATUS.WAITING_FOR_START
  );
}
