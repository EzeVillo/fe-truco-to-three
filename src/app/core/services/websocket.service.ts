import { Injectable, inject } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import { Subject, Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../auth/auth.store';
import { AuthRefreshService } from '../auth/auth-refresh.service';
import { ACCESS_TOKEN_REFRESH_SKEW_MS } from '../auth/auth.tokens';

/** Cada cuánto late el reloj que detecta suspensiones de la página. */
const FREEZE_CHECK_INTERVAL_MS = 1_000;
/** Hueco entre latidos a partir del cual asumimos que el sistema suspendió la página. */
const FREEZE_THRESHOLD_MS = 5_000;
/** Espera entre reintentos de conexión (y del refresh previo a conectar). */
const RECONNECT_DELAY_MS = 5_000;
/** Tope para establecer la conexión: un intento colgado se descarta y se reintenta. */
const CONNECTION_TIMEOUT_MS = 15_000;

@Injectable({ providedIn: 'root' })
export class WebSocketService implements OnDestroy {
  private readonly authStore = inject(AuthStore);
  private readonly authRefreshService = inject(AuthRefreshService);
  private client!: Client;
  private readonly connected$ = new Subject<boolean>();
  private refreshBeforeConnectInFlight: Promise<void> | null = null;
  private freezeCheckTimer: ReturnType<typeof setInterval> | null = null;
  private lastTickAt = 0;
  private wasSuspended = false;

  readonly connected = this.connected$.asObservable();

  /**
   * Estado actual de la conexión. `connected` no lo repite al suscribirse: quien
   * se suscribe con el socket ya abierto lo necesita para no confundir la primera
   * reconexión con la conexión inicial.
   */
  get isConnected(): boolean {
    return this.client?.connected ?? false;
  }

  connect(): void {
    if (this.client?.active) {
      return;
    }

    this.client = new Client({
      brokerURL: this.buildBrokerUrl(),
      connectHeaders: this.buildConnectHeaders(),
      beforeConnect: async () => {
        await this.refreshAccessTokenUntilReachable();
        this.client.connectHeaders = this.buildConnectHeaders();
      },
      reconnectDelay: RECONNECT_DELAY_MS,
      connectionTimeout: CONNECTION_TIMEOUT_MS,
      // Un socket muerto puede no emitir `close` nunca: no esperar su cierre.
      discardWebsocketOnCommFailure: true,
      debug: () => undefined,
      onConnect: () => {
        this.connected$.next(true);
      },
      onDisconnect: () => {
        this.connected$.next(false);
      },
      onStompError: (frame) => {
        if (this.isAuthenticationFrame(frame.headers['message'], frame.body)) {
          this.recoverAuthenticationError();
          return;
        }

        console.error('STOMP error — message:', frame.headers['message'], '| body:', frame.body);
        this.connected$.next(false);
      },
      onWebSocketError: (evt) => {
        console.error('WS error', evt);
      },
      onWebSocketClose: (evt) => {
        console.warn(
          'WS closed — code:',
          (evt as CloseEvent).code,
          'reason:',
          (evt as CloseEvent).reason,
        );
      },
    });

    this.startResumeMonitor();
    this.client.activate();
  }

  /**
   * Recupera la conexión al volver a la app. En el celular, salir del navegador
   * (p. ej. para mandar el enlace de la partida) suspende la página y mata el
   * socket; iOS puede dejarlo en `OPEN` sin emitir `close`, y como el broker no
   * ofrece heartbeats, el cliente STOMP nunca se entera.
   *
   * La suspensión se detecta por el hueco entre latidos y no por el tiempo oculta:
   * en escritorio una pestaña de fondo suele seguir corriendo con el socket sano.
   * Chrome espacia los timers de fondo hasta 1 por minuto, indistinguible de una
   * suspensión corta: por eso con la página oculta sólo se anota, y el socket se
   * reemplaza una única vez al volver.
   */
  private startResumeMonitor(): void {
    if (this.freezeCheckTimer !== null) {
      return;
    }

    this.lastTickAt = Date.now();
    this.wasSuspended = false;
    this.freezeCheckTimer = setInterval(this.checkFreeze, FREEZE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', this.onForeground);
    window.addEventListener('pageshow', this.onForeground);
    window.addEventListener('online', this.onOnline);
  }

  private stopResumeMonitor(): void {
    if (this.freezeCheckTimer !== null) {
      clearInterval(this.freezeCheckTimer);
      this.freezeCheckTimer = null;
    }
    document.removeEventListener('visibilitychange', this.onForeground);
    window.removeEventListener('pageshow', this.onForeground);
    window.removeEventListener('online', this.onOnline);
  }

  private readonly checkFreeze = (): void => {
    const now = Date.now();
    if (now - this.lastTickAt >= FREEZE_THRESHOLD_MS) {
      this.wasSuspended = true;
    }
    this.lastTickAt = now;

    if (this.wasSuspended && document.visibilityState === 'visible') {
      this.wasSuspended = false;
      this.replaceSocket();
    }
  };

  private readonly onForeground = (): void => {
    this.checkFreeze();
    // Sin socket en curso estamos esperando el próximo reintento: adelantarlo.
    if (document.visibilityState === 'visible' && !this.client.webSocket) {
      this.replaceSocket();
    }
  };

  /** Volvió la red (o cambió de wifi a datos): el socket anterior ya no sirve. */
  private readonly onOnline = (): void => this.replaceSocket();

  /** Descarta el socket actual sin esperar su cierre y abre otro enseguida. */
  private replaceSocket(): void {
    if (!this.client?.active) {
      return;
    }

    const client = this.client;
    void client.deactivate({ force: true }).then(() => client.activate());
  }

  private buildConnectHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.authStore.accessToken() ?? ''}`,
    };
  }

  private shouldRefreshBeforeConnect(): boolean {
    const token = this.authStore.accessToken();
    const expiresAt = this.authStore.accessTokenExpiresAt();

    if (!token || !this.authStore.refreshToken()) {
      return false;
    }

    return expiresAt === null || Date.now() >= expiresAt - ACCESS_TOKEN_REFRESH_SKEW_MS;
  }

  private isAccessTokenExpiredForConnect(): boolean {
    const token = this.authStore.accessToken();
    const expiresAt = this.authStore.accessTokenExpiresAt();

    return !!token && expiresAt !== null && Date.now() >= expiresAt - ACCESS_TOKEN_REFRESH_SKEW_MS;
  }

  /**
   * Si `beforeConnect` falla, el cliente STOMP abandona sin programar otro intento.
   * Al volver a la app con el token vencido es común que la red todavía no esté:
   * se insiste mientras el error sea transitorio.
   */
  private async refreshAccessTokenUntilReachable(): Promise<void> {
    for (;;) {
      try {
        return await this.refreshAccessTokenBeforeConnect();
      } catch (error) {
        const isTransient =
          error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
        if (!isTransient) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, RECONNECT_DELAY_MS));
        if (!this.client.active) {
          return;
        }
      }
    }
  }

  private refreshAccessTokenBeforeConnect(force = false): Promise<void> {
    if (!this.authStore.refreshToken() && this.isAccessTokenExpiredForConnect()) {
      this.authStore.clearSession();
      return Promise.reject(new Error('Access token expired without refresh token'));
    }

    if (!force && !this.shouldRefreshBeforeConnect()) {
      return Promise.resolve();
    }

    if (!this.authStore.refreshToken()) {
      this.authStore.clearSession();
      return Promise.reject(new Error('Refresh token unavailable'));
    }

    if (this.refreshBeforeConnectInFlight) {
      return this.refreshBeforeConnectInFlight;
    }

    this.refreshBeforeConnectInFlight = firstValueFrom(this.authRefreshService.refresh()).then(
      () => undefined,
    );

    return this.refreshBeforeConnectInFlight.finally(() => {
      this.refreshBeforeConnectInFlight = null;
    });
  }

  private isAuthenticationFrame(message: string | undefined, body: string | undefined): boolean {
    const text = `${message ?? ''} ${body ?? ''}`.toLowerCase();
    return (
      text.includes('unauthorized') ||
      text.includes('authentication') ||
      text.includes('token') ||
      text.includes('jwt')
    );
  }

  private recoverAuthenticationError(): void {
    this.connected$.next(false);

    void this.refreshAccessTokenBeforeConnect(true)
      .then(() => this.reconnect())
      .catch(() => {
        this.authStore.clearSession();
        this.disconnect();
      });
  }

  private reconnect(): void {
    if (!this.client) {
      return;
    }

    void this.client.deactivate().then(() => {
      this.client.connectHeaders = this.buildConnectHeaders();
      this.client.activate();
    });
  }

  /**
   * Rebindea la conexión STOMP a las credenciales vigentes. Necesario cuando el
   * principal autenticado cambia sin recargar la página (típicamente al pasar de
   * invitado a una cuenta real tras login/registro): `connect()` es idempotente
   * (no-op si el cliente ya está activo), así que la sesión STOMP seguiría atada
   * al usuario anterior y los eventos de `/user/queue/**` (colas POR USUARIO) nunca
   * llegarían al nuevo principal — el tablero, hidratado por snapshot REST, se ve
   * bien pero queda congelado tras la primera acción hasta un refresh manual.
   *
   * Si todavía no hay cliente activo, delega en `connect()` (alta normal).
   */
  rebindCredentials(): void {
    if (this.client?.active) {
      this.reconnect();
    } else {
      this.connect();
    }
  }

  private buildBrokerUrl(): string {
    const baseUrl = new URL(environment.wsUrl, window.location.origin);
    baseUrl.protocol = baseUrl.protocol === 'https:' ? 'wss:' : 'ws:';

    return baseUrl.toString();
  }

  disconnect(): void {
    this.stopResumeMonitor();
    if (this.client?.active) {
      this.client.deactivate();
    }
  }

  subscribe<T>(destination: string, headers?: Record<string, string>): Observable<T> {
    return new Observable<T>((observer) => {
      let subscription: StompSubscription | undefined;

      const doSubscribe = (): void => {
        subscription?.unsubscribe();
        subscription = this.client.subscribe(
          destination,
          (message: IMessage) => {
            try {
              observer.next(JSON.parse(message.body) as T);
            } catch {
              console.error('Error parsing STOMP message', message.body);
            }
          },
          headers,
        );
      };

      if (this.client?.connected) {
        doSubscribe();
      }

      const connSub = this.connected.subscribe((isConnected) => {
        if (isConnected) {
          doSubscribe();
        } else {
          subscription?.unsubscribe();
          subscription = undefined;
        }
      });

      return () => {
        connSub.unsubscribe();
        subscription?.unsubscribe();
      };
    });
  }

  publish(destination: string, body: unknown): void {
    if (!this.client?.connected) {
      console.warn('WebSocket no conectado. Mensaje descartado:', destination);
      return;
    }
    this.client.publish({
      destination,
      body: JSON.stringify(body),
    });
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.connected$.complete();
  }
}
