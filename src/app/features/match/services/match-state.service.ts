import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import type { Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { WebSocketService } from '../../../core/services/websocket.service';
import type { MatchState } from '../../../core/models/match.models';
import type {
  MatchWsEvent,
  MatchDerivedEvent,
  MatchEndedEvent,
  SetWonPayload,
  EnvidoResolvedPayload,
  SetScoreChangedPayload,
  AvailableActionsUpdatedPayload,
} from '../models/match-ws-events';
import { applyMatchEvent, applyMatchDerivedEvent } from '../reducers/match-event.reducer';
import { MatchEventQueueService } from './match-event-queue.service';
import { MatchCallAudioService } from './match-call-audio.service';
import { MatchActionsService } from './match-actions.service';
import { SpectatorCountStore } from '../../../shared/services/spectator-count.store';

interface MatchSnapshot extends MatchState {
  stateVersion: number;
}

/**
 * Eventos del temporizador de turno: viajan por /user/queue/match pero son
 * derivados (sin stateVersion). Ver docs/CONTRATOS_API.md §9.5 y feature 013.
 */
function isTimerEvent(event: MatchWsEvent): boolean {
  const type: string = event.eventType;
  return type === 'ACTION_DEADLINE_SET' || type === 'ACTION_DEADLINE_CLEARED';
}

/**
 * Eventos de revancha: viajan por /user/queue/match con matchId de la partida
 * original, pero se rutean por canal dedicado fuera de la cola ack-gated y de
 * la reconciliación por stateVersion. Ver research D1 (feature 014).
 */
function isRematchEvent(event: MatchWsEvent): boolean {
  const type: string = event.eventType;
  return (
    type === 'REMATCH_AVAILABLE' ||
    type === 'REMATCH_OPPONENT_WANTS' ||
    type === 'REMATCH_CONFIRMED' ||
    type === 'REMATCH_CLOSED_BY_LEAVE' ||
    type === 'REMATCH_EXPIRED'
  );
}

/**
 * SPECTATOR_COUNT_CHANGED viaja por /user/queue/match hacia ambos jugadores cuando
 * un espectador entra/sale (§9.5a), pero el contador de espectadores NO es estado
 * transaccional del juego: no lo necesita la pantalla del jugador. Crucialmente,
 * llega sin un `stateVersion` que encaje en la secuencia, así que si pasara por la
 * reconciliación normal caería en la rama de "hueco" y dispararía un re-fetch
 * espurio: el tablero parpadea (se ve como una recarga) y la cola ack-gated se
 * limpia, tragándose los modales de envido/set pendientes. Se ignora fuera de
 * banda, igual que los eventos del temporizador (feature 026).
 */
function isSpectatorCountEvent(event: MatchWsEvent): boolean {
  return event.eventType === 'SPECTATOR_COUNT_CHANGED';
}

@Injectable()
export class MatchStateService {
  private readonly http = inject(HttpClient);
  private readonly wsService = inject(WebSocketService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly eventQueue = inject(MatchEventQueueService);
  private readonly matchActions = inject(MatchActionsService);
  private readonly spectatorCountStore = inject(SpectatorCountStore);
  private readonly callAudio = inject(MatchCallAudioService);

  readonly state = signal<MatchState | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<boolean>(false);

  // Offset servidor↔cliente (epochMillis) para corregir el desfase de reloj al
  // calcular el restante del temporizador desde el snapshot REST (feature 013).
  // Se actualiza con el `timestamp` (epochMillis del servidor) de cada evento WS.
  private readonly _serverClockOffsetMs = signal<number>(0);
  readonly serverClockOffsetMs = this._serverClockOffsetMs.asReadonly();
  readonly matchEvent$ = new Subject<MatchWsEvent>();
  readonly matchEnded$ = new Subject<MatchEndedEvent>();
  readonly setWon$ = new Subject<SetWonPayload>();
  readonly envidoResolved$ = new Subject<EnvidoResolvedPayload>();
  /** Canal dedicado para eventos REMATCH_*. Fuera de la cola ack-gated y de stateVersion. */
  readonly rematch$ = new Subject<MatchWsEvent>();
  /**
   * Notifica que una partida pre-juego se cerró sin llegar a jugarse (cancelación
   * del anfitrión / timeout → `MATCH_CANCELLED`). La pantalla muestra un aviso y
   * navega al lobby. Feature 015 (research D7).
   */
  readonly preMatchClosed$ = new Subject<{ reason: 'CANCELLED' }>();

  private lastApplied = 0;
  private lastSeenVersion = 0;
  private buffer: MatchWsEvent[] = [];
  private derivedBuffer: MatchDerivedEvent[] = [];
  private subscriptions: Subscription[] = [];
  private currentMatchId: string | null = null;
  private wasConnected = false;
  private refreshing = false;
  private ensuringRoster = false;
  /**
   * El fin del match (`matchEnded$`) se emite una sola vez por partida. Sin esto,
   * cada re-bootstrap sobre un match ya `FINISHED` (reconexión del WS tras quedar
   * inactivo en la pantalla final) lo re-emitía, reabriendo el diálogo de
   * resultado y re-disparando el SFX de victoria. Se resetea en `init()`.
   */
  private matchEndedEmitted = false;

  init(matchId: string): void {
    this.currentMatchId = matchId;
    this.loading.set(true);
    this.error.set(false);
    this.state.set(null);
    this.lastApplied = 0;
    this.lastSeenVersion = 0;
    this.matchEndedEmitted = false;
    this.buffer = [];
    this.derivedBuffer = [];
    // El conteo de espectadores arranca en 0; lo siembra el snapshot REST (§4.14,
    // campo `spectatorCount`) al entrar/recargar y lo mantiene en vivo el push
    // SPECTATOR_COUNT_CHANGED (feature 026).
    this.spectatorCountStore.reset();

    this.unsubscribeAll();
    this.eventQueue.clear();
    // Arrancar sin lock optimista heredado de una partida anterior (servicio singleton).
    this.matchActions.clearActionPending();

    this.eventQueue.init({
      getViewerSeat: () => this.state()?.viewerSeat ?? null,
      applyTransactional: (e) => this.applyAndIncrement(e),
      applyDerived: (e) => this.applyDerivedEvent(e),
      getCallAudioDurationMs: (e) => this.callAudio.getCallDurationMs(e),
    });

    // Establece la conexión WebSocket si no está activa
    this.wsService.connect();

    // Subscribe to WS channels BEFORE the GET to avoid losing events
    const matchSub = this.wsService
      .subscribe<MatchWsEvent>('/user/queue/match')
      .subscribe((event) => {
        this.updateServerClockOffset(event.timestamp);
        // Los eventos de revancha se rutean por canal dedicado: fuera de la cola
        // ack-gated y de la reconciliación por stateVersion (research D1, feature 014).
        if (isRematchEvent(event)) {
          this.rematch$.next(event);
          return;
        }
        // `/user/queue/match` es una cola POR USUARIO, no por partida: tras crear y
        // abandonar varias salas pueden llegar eventos rezagados de una partida
        // anterior (típico: un `MATCH_CANCELLED` de la sala que acabás de dejar). Si
        // no filtramos por matchId, ese evento cancela la sala recién creada y se
        // pierde la pantalla de espera (y su código). Descartamos lo ajeno.
        if (this.isStaleMatchEvent(event.matchId)) {
          return;
        }
        // El contador de espectadores no es estado de juego: se publica al store
        // global (lo lee el header) pero se procesa fuera de la reconciliación por
        // stateVersion para evitar el re-fetch espurio que parpadea el tablero y
        // descarta los modales pendientes (feature 026).
        if (isSpectatorCountEvent(event)) {
          this.spectatorCountStore.set(
            (event.payload as { spectatorCount: number }).spectatorCount,
          );
          return;
        }
        if (event.eventType === 'PLAYER_JOINED') {
          this.refresh();
        }
        // Los eventos del temporizador viajan por /user/queue/match pero con
        // stateVersion null: se tratan como derivados (no avanzan stateVersion ni
        // disparan detección de huecos). Ver docs/CONTRATOS_API.md §9.5 (research D1).
        if (isTimerEvent(event)) {
          const derived = event as unknown as MatchDerivedEvent;
          if (this.loading()) {
            this.derivedBuffer.push(derived);
          } else {
            this.processLiveDerivedEvent(derived);
          }
          return;
        }
        if (this.loading()) {
          this.buffer.push(event);
        } else {
          this.processLiveEvent(event);
        }
      });

    const derivedSub = this.wsService
      .subscribe<MatchDerivedEvent>('/user/queue/match-derived')
      .subscribe((event) => {
        this.updateServerClockOffset(event.timestamp);
        // El backend puede enviar REMATCH_* por match-derived en lugar de match.
        // Ambos canales los redirigen al canal dedicado (research D1, feature 014).
        if (isRematchEvent(event as unknown as MatchWsEvent)) {
          this.rematch$.next(event as unknown as MatchWsEvent);
          return;
        }
        // Mismo motivo que en `/user/queue/match`: descartar derivados rezagados de
        // una partida anterior (la cola es por usuario).
        if (this.isStaleMatchEvent(event.matchId)) {
          return;
        }
        if (this.loading()) {
          this.derivedBuffer.push(event);
        } else {
          this.processLiveDerivedEvent(event);
        }
      });

    this.subscriptions.push(matchSub, derivedSub);

    // Fetch initial state
    this.fetchSnapshot(matchId);

    // Watch for reconnections. Lo habitual es entrar con el socket ya abierto (lo
    // conecta la presencia al iniciar la app): sin este valor inicial, la primera
    // reconexión pasaría por conexión inicial y no se recuperaría lo perdido.
    this.wasConnected = this.wsService.isConnected;
    const connSub = this.wsService.connected.subscribe((isConnected) => {
      if (!this.wasConnected && isConnected && this.currentMatchId) {
        // First connection - no-op, bootstrap handles it
      } else if (this.wasConnected && !isConnected) {
        // Disconnected - will reconnect automatically
      } else if (this.wasConnected && isConnected && !this.loading() && this.currentMatchId) {
        // Reconnected after being disconnected - re-bootstrap
        this.eventQueue.flushImmediately();
        this.loading.set(true);
        this.error.set(false);
        this.buffer = [];
        this.derivedBuffer = [];
        this.fetchSnapshot(this.currentMatchId);
      }
      this.wasConnected = isConnected || this.wasConnected;
    });

    this.subscriptions.push(connSub);

    // Una acción del jugador falló en la red: recargamos el snapshot para
    // reconciliar el estado real. El snapshot, al aplicarse, libera el lock
    // optimista (clearActionPending en fetchSnapshot), así no quedan acciones
    // obsoletas del turno anterior re-habilitadas ni la UI trabada para siempre.
    const actionErrorSub = this.matchActions.actionError$.subscribe(() => {
      this.triggerRefetch();
    });
    this.subscriptions.push(actionErrorSub);
  }

  destroy(): void {
    this.eventQueue.clear();
    this.matchActions.clearActionPending();
    this.unsubscribeAll();
    this.spectatorCountStore.reset();
    this.matchEvent$.complete();
    this.matchEnded$.complete();
    this.setWon$.complete();
    this.envidoResolved$.complete();
    this.rematch$.complete();
    this.preMatchClosed$.complete();
    this.currentMatchId = null;
  }

  /**
   * Refresca SOLO el roster/estado pre-juego (rival y status) sin reiniciar la
   * reconciliación por stateVersion ni pisar un estado más avanzado. Se usa ante
   * `PLAYER_JOINED`/`PLAYER_READY`, cuyo payload no trae el username del rival.
   *
   * A diferencia de `fetchSnapshot` (init/reconexión), NO toca `lastApplied`/
   * `lastSeenVersion` ni reemplaza el estado completo: así una respuesta que
   * llega tarde no puede revertir un `MATCH_FORFEITED`/`SET_STARTED` ya aplicado
   * (carrera detectada en feature 015). Best-effort: si falla, no rompe nada.
   */
  refresh(): void {
    if (!this.currentMatchId || this.loading() || this.refreshing) {
      return;
    }
    const current = this.state();
    // Solo aplica en estados previos al juego; si ya arrancó/terminó, no hay roster que refrescar.
    if (!current || (current.status !== 'WAITING_FOR_PLAYERS' && current.status !== 'READY')) {
      return;
    }
    this.refreshing = true;
    const url = `${environment.apiUrl}/matches/${this.currentMatchId}`;
    const sub = this.http.get<MatchSnapshot>(url).subscribe({
      next: (snap) => {
        this.refreshing = false;
        const cur = this.state();
        // El estado pudo avanzar mientras la request estaba en vuelo: no pisarlo.
        if (!cur || (cur.status !== 'WAITING_FOR_PLAYERS' && cur.status !== 'READY')) {
          return;
        }
        if (snap.stateVersion < this.lastApplied) {
          return; // snapshot viejo respecto a lo ya aplicado por eventos
        }
        this.state.set({
          ...cur,
          status: snap.status,
          playerOneUsername: snap.playerOneUsername,
          playerTwoUsername: snap.playerTwoUsername,
          // Mantener fresca la vista de sala (joinCode/visibilidad/ready) al pasar
          // de WAITING_FOR_PLAYERS a READY cuando entra el segundo jugador (§4.14).
          lobby: snap.lobby,
        });
      },
      error: () => {
        this.refreshing = false;
      },
    });
    this.subscriptions.push(sub);
  }

  /**
   * `true` si el evento pertenece a una partida distinta de la actual. Permisivo:
   * si el evento no trae matchId o todavía no hay partida activa, no se descarta.
   */
  private isStaleMatchEvent(matchId: string | undefined): boolean {
    return !!matchId && !!this.currentMatchId && matchId !== this.currentMatchId;
  }

  private fetchSnapshot(matchId: string): void {
    const url = `${environment.apiUrl}/matches/${matchId}`;
    const sub = this.http.get<MatchSnapshot>(url).subscribe({
      next: (snapshot) => {
        this.state.set(snapshot);
        this.lastApplied = snapshot.stateVersion;
        this.lastSeenVersion = snapshot.stateVersion;
        // El snapshot REST ahora trae el conteo de espectadores (§4.14): lo
        // sembramos al entrar/recargar/reconectar para que el badge esté presente
        // sin esperar el próximo push SPECTATOR_COUNT_CHANGED. Sólo si viene en la
        // respuesta (campo opcional); si no, se conserva lo último que dejó el WS.
        if (typeof snapshot.spectatorCount === 'number') {
          this.spectatorCountStore.set(snapshot.spectatorCount);
        }
        // Un re-fetch (hueco/reconexión) reemplaza el estado completo: el lock
        // optimista ya no aplica, lo limpiamos para no dejar la UI trabada.
        this.matchActions.clearActionPending();
        this.drainBuffers();
        this.loading.set(false);
        this.refreshPreMatchRosterIfNeeded();

        // If match already finished, emit match ended
        if (snapshot.status === 'FINISHED') {
          this.emitMatchEndedFromState(snapshot);
        }
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
    this.subscriptions.push(sub);
  }

  private drainBuffers(): void {
    // Drain transactional buffer
    this.buffer.sort((a, b) => a.stateVersion - b.stateVersion);
    for (const event of this.buffer) {
      if (event.stateVersion <= this.lastApplied) {
        continue;
      }
      if (event.stateVersion === this.lastApplied + 1) {
        this.applyAndIncrement(event);
        this.lastSeenVersion = event.stateVersion;
      } else {
        // Gap detected - re-fetch
        this.triggerRefetch();
        return;
      }
    }
    this.buffer = [];

    // Drain derived buffer
    for (const event of this.derivedBuffer) {
      this.applyDerivedEvent(event);
    }
    this.derivedBuffer = [];
  }

  private processLiveEvent(event: MatchWsEvent): void {
    if (event.stateVersion <= this.lastSeenVersion) {
      // Duplicate or old event - discard
      return;
    }
    if (event.stateVersion === this.lastSeenVersion + 1) {
      this.lastSeenVersion = event.stateVersion;
      this.eventQueue.enqueueTransactional(event);
    } else {
      // Gap detected - re-fetch
      this.triggerRefetch();
    }
  }

  private updateServerClockOffset(eventTimestamp: number): void {
    if (typeof eventTimestamp === 'number' && Number.isFinite(eventTimestamp)) {
      this._serverClockOffsetMs.set(eventTimestamp - Date.now());
    }
  }

  private processLiveDerivedEvent(event: MatchDerivedEvent): void {
    // La cola retrasa el momento del Subject.next pero no afecta a los
    // consumidores (p. ej. AvailableActionsService): siguen suscritos a los
    // mismos Observables y reciben los eventos en el orden causal correcto.
    this.eventQueue.enqueueDerived(event);
  }

  private applyAndIncrement(event: MatchWsEvent): void {
    const current = this.state();
    if (!current) {
      return;
    }

    const next = applyMatchEvent(current, event);
    this.state.set(next);
    this.lastApplied = event.stateVersion;
    // El lock optimista NO se libera en cualquier evento transaccional: hacerlo
    // en `CARD_PLAYED` (lo que llegaba antes) deja una ventana donde
    // `actionPending=false` pero `availableActions` aún refleja el turno anterior,
    // porque las acciones solo las refresca el evento derivado
    // `AVAILABLE_ACTIONS_UPDATED` (otro canal WS). En esa ventana los botones se
    // re-habilitan con acciones obsoletas por unos ms → flicker.
    // El release autoritativo está en `applyDerivedEvent` (AVAILABLE_ACTIONS_UPDATED
    // del viewer). Acá sólo un safety net para eventos que resetean la ronda/partida
    // (availableActions → []), así el lock no queda trabado si el derivado no llega.
    if (
      event.eventType === 'ROUND_STARTED' ||
      event.eventType === 'SET_STARTED' ||
      event.eventType === 'MATCH_FINISHED' ||
      event.eventType === 'MATCH_ABANDONED' ||
      event.eventType === 'MATCH_FORFEITED'
    ) {
      this.matchActions.clearActionPending();
    }
    this.matchEvent$.next(event);

    if (
      event.eventType === 'MATCH_FINISHED' ||
      event.eventType === 'MATCH_ABANDONED' ||
      event.eventType === 'MATCH_FORFEITED'
    ) {
      this.emitMatchEnded(event);
    }

    if (event.eventType === 'SET_SCORE_CHANGED') {
      const payload = event.payload as SetScoreChangedPayload;
      if (payload.setsWonPlayerOne > current.setsWonPlayerOne) {
        this.setWon$.next({ winnerSeat: 'PLAYER_ONE' });
      } else if (payload.setsWonPlayerTwo > current.setsWonPlayerTwo) {
        this.setWon$.next({ winnerSeat: 'PLAYER_TWO' });
      }
    }

    if (event.eventType === 'ENVIDO_RESOLVED') {
      this.envidoResolved$.next(event.payload as EnvidoResolvedPayload);
    }

    // En partidas PÚBLICAS el rival entra por autostart y el host nunca pasa por
    // READY: el `SET_STARTED` no trae el roster, así que `playerTwoUsername`
    // quedaría null. Completamos las identidades faltantes (seguro: son inmutables).
    if (event.eventType === 'SET_STARTED') {
      this.ensureRosterNames();
    }

    // Eventos de sala de espera (pre-juego). Feature 015 (research D7).
    if (
      (event.eventType === 'PLAYER_JOINED' || event.eventType === 'PLAYER_READY') &&
      next.status !== 'IN_PROGRESS'
    ) {
      // El payload no trae el username del rival ni el status: re-sync del snapshot.
      this.refresh();
    }

    if (event.eventType === 'MATCH_CANCELLED') {
      this.preMatchClosed$.next({ reason: 'CANCELLED' });
    }
  }

  private applyDerivedEvent(event: MatchDerivedEvent): void {
    const current = this.state();
    if (!current) {
      return;
    }
    const next = applyMatchDerivedEvent(current, event);
    this.state.set(next);
    // Release autoritativo del lock optimista: el backend refrescó las
    // `availableActions` del viewer, así que el nuevo estado ya es la fuente de
    // verdad y no hay riesgo de re-habilitar acciones obsoletas. Liberar acá (y no
    // en el evento transaccional) cierra la ventana de flicker entre el tap del
    // jugador y la confirmación del backend. Sólo cuando el asiento es el del viewer
    // (el reducer ignora los demás, pero el lock tampoco debe soltarse con ellos).
    if (
      event.eventType === 'AVAILABLE_ACTIONS_UPDATED' &&
      (event.payload as AvailableActionsUpdatedPayload).seat === current.viewerSeat
    ) {
      this.matchActions.clearActionPending();
    }
  }

  private triggerRefetch(): void {
    if (!this.currentMatchId || this.loading()) {
      return;
    }
    this.loading.set(true);
    this.buffer = [];
    this.derivedBuffer = [];
    this.eventQueue.clear();
    this.lastSeenVersion = this.lastApplied;
    this.fetchSnapshot(this.currentMatchId);
  }

  private refreshPreMatchRosterIfNeeded(): void {
    const current = this.state();
    if (current?.status === 'READY' && current.playerTwoUsername === null) {
      this.refresh();
    } else if (current?.status === 'IN_PROGRESS' && current.playerTwoUsername === null) {
      // El host carga directo en una pública ya IN_PROGRESS por autostart: el
      // snapshot inicial puede no traer el roster aún. Completar identidades.
      this.ensureRosterNames();
    }
  }

  /**
   * Garantiza que ambos jugadores tengan nombre, sin importar el `status`. Los
   * usernames son identidades inmutables durante la partida, por lo que parchearlos
   * es seguro ante carreras (a diferencia de `refresh()`, que toca `status` y por
   * eso se limita al pre-juego). Necesario en partidas PÚBLICAS: el rival entra por
   * autostart, el host no pasa por READY y el `SET_STARTED` no trae el roster, con
   * lo que `playerTwoUsername` queda null y se propaga al marcador y a los modales.
   */
  private ensureRosterNames(): void {
    if (!this.currentMatchId || this.ensuringRoster) {
      return;
    }
    const current = this.state();
    if (!current || current.status === 'FINISHED') {
      return;
    }
    if (current.playerOneUsername && current.playerTwoUsername) {
      return; // roster completo
    }
    this.ensuringRoster = true;
    const url = `${environment.apiUrl}/matches/${this.currentMatchId}`;
    const sub = this.http.get<MatchSnapshot>(url).subscribe({
      next: (snap) => {
        this.ensuringRoster = false;
        const cur = this.state();
        if (!cur) {
          return;
        }
        // Solo completar identidades faltantes; nunca tocar status/score/ronda.
        this.state.set({
          ...cur,
          playerOneUsername: cur.playerOneUsername || snap.playerOneUsername,
          playerTwoUsername: cur.playerTwoUsername ?? snap.playerTwoUsername,
        });
      },
      error: () => {
        this.ensuringRoster = false;
      },
    });
    this.subscriptions.push(sub);
  }

  private emitMatchEnded(event: MatchWsEvent): void {
    if (this.matchEndedEmitted) {
      return;
    }
    const payload = event.payload as {
      winnerSeat: 'PLAYER_ONE' | 'PLAYER_TWO';
      setsWonPlayerOne: number;
      setsWonPlayerTwo: number;
    };
    const reason: MatchEndedEvent['reason'] =
      event.eventType === 'MATCH_FINISHED'
        ? 'FINISHED'
        : event.eventType === 'MATCH_ABANDONED'
          ? 'ABANDONED'
          : 'FORFEITED';

    this.matchEndedEmitted = true;
    this.matchEnded$.next({
      winnerSeat: payload.winnerSeat,
      setsWonPlayerOne: payload.setsWonPlayerOne,
      setsWonPlayerTwo: payload.setsWonPlayerTwo,
      reason,
    });
  }

  private emitMatchEndedFromState(state: MatchState): void {
    if (this.matchEndedEmitted) {
      return;
    }
    // When loading an already-finished match, we don't know the exact reason
    // Default to FINISHED; this is an edge case
    const winnerSeat: 'PLAYER_ONE' | 'PLAYER_TWO' =
      state.matchWinner === state.playerOneUsername ? 'PLAYER_ONE' : 'PLAYER_TWO';

    this.matchEndedEmitted = true;
    this.matchEnded$.next({
      winnerSeat,
      setsWonPlayerOne: state.setsWonPlayerOne,
      setsWonPlayerTwo: state.setsWonPlayerTwo,
      reason: 'FINISHED',
    });
  }

  private unsubscribeAll(): void {
    for (const sub of this.subscriptions) {
      sub.unsubscribe();
    }
    this.subscriptions = [];
  }
}
