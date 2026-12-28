import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../auth/auth.store';
import { WebSocketService } from './websocket.service';
import { MatchStateService } from '../../features/match/services/match-state.service';
import { MatchEventQueueService } from '../../features/match/services/match-event-queue.service';
import { MatchActionsService } from '../../features/match/services/match-actions.service';
import { MatchCallAudioService } from '../../features/match/services/match-call-audio.service';

/**
 * Reproduce lo que pasa en el celular al salir del navegador (p. ej. para mandar
 * el enlace de la partida por WhatsApp) y volver: el sistema congela la pestaña
 * (no corren timers) y mata el socket, a veces sin avisar con `close`.
 *
 * Usa el cliente STOMP real contra un broker falso: mockear `Client` ocultaría
 * justamente la parte que falla.
 */
class FakeSocket {
  static readonly all: FakeSocket[] = [];

  readyState = 0;
  binaryType = 'arraybuffer';
  onopen: (() => void) | null = null;
  onmessage: ((evt: { data: string }) => void) | null = null;
  onclose: ((evt: { code: number; reason: string; wasClean: boolean }) => void) | null = null;
  onerror: ((evt: unknown) => void) | null = null;
  /** Suscripciones vivas: id → destino. */
  readonly subscriptions = new Map<string, string>();
  private dead = false;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    }, 10);
  }

  send(raw: string): void {
    if (this.dead || this.readyState !== 1) {
      return;
    }
    const [head] = raw.split('\n\n');
    const [command, ...lines] = head.split('\n');
    const headers = new Map(lines.map((l) => l.split(':') as [string, string]));

    if (command === 'CONNECT') {
      // Igual que el backend: el broker simple de Spring no ofrece heartbeats.
      this.onmessage?.({ data: 'CONNECTED\nversion:1.2\nheart-beat:0,0\n\n\0' });
    } else if (command === 'SUBSCRIBE') {
      this.subscriptions.set(headers.get('id') ?? '', headers.get('destination') ?? '');
    } else if (command === 'UNSUBSCRIBE') {
      this.subscriptions.delete(headers.get('id') ?? '');
    }
  }

  close(): void {
    // Un socket muerto no completa el cierre: `close` no llega nunca.
    this.readyState = this.dead ? 2 : 3;
    if (!this.dead) {
      this.onclose?.({ code: 1000, reason: '', wasClean: true });
    }
  }

  push(destination: string, body: unknown): void {
    if (this.dead) {
      return;
    }
    for (const [id, dest] of this.subscriptions) {
      if (dest === destination) {
        this.onmessage?.({
          data: `MESSAGE\nsubscription:${id}\nmessage-id:1\ndestination:${dest}\n\n${JSON.stringify(body)}\0`,
        });
      }
    }
  }

  /** El sistema mata el socket sin avisar: `readyState` sigue en OPEN. */
  dieSilently(): void {
    this.dead = true;
  }

  /** El sistema mata el socket y el navegador sí lo informa. */
  dieWithCloseEvent(): void {
    this.dead = true;
    this.readyState = 3;
    this.onclose?.({ code: 1006, reason: '', wasClean: false });
  }
}

const lastSocket = (): FakeSocket => FakeSocket.all[FakeSocket.all.length - 1];

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Avanza el reloj sin correr timers: la página estuvo suspendida. */
function freezePage(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

describe('Volver a la app después de salir del navegador', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    FakeSocket.all.length = 0;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MatchStateService,
        MatchEventQueueService,
        MatchActionsService,
        MatchCallAudioService,
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  async function connect(): Promise<WebSocketService> {
    const ws = TestBed.inject(WebSocketService);
    ws.connect();
    await vi.advanceTimersByTimeAsync(50);
    return ws;
  }

  it('reemplaza un socket que murió sin emitir close', async () => {
    const ws = await connect();
    const received: unknown[] = [];
    ws.subscribe('/user/queue/match').subscribe((e) => received.push(e));

    setVisibility('hidden');
    lastSocket().dieSilently();
    freezePage(60_000);
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(1_000);

    expect(FakeSocket.all).toHaveLength(2);
    lastSocket().push('/user/queue/match', { eventType: 'PLAYER_JOINED' });
    expect(received).toEqual([{ eventType: 'PLAYER_JOINED' }]);
  });

  it('reconecta enseguida, sin esperar el reintento de 5 s, si el socket se cerró', async () => {
    await connect();

    setVisibility('hidden');
    freezePage(60_000);
    lastSocket().dieWithCloseEvent();
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(1_000);

    expect(FakeSocket.all).toHaveLength(2);
  });

  it('no corta el socket si la pestaña quedó oculta pero siguió corriendo (escritorio)', async () => {
    await connect();

    setVisibility('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(1_000);

    expect(FakeSocket.all).toHaveLength(1);
  });

  it('con los timers de fondo espaciados (Chrome) reconecta una sola vez, al volver', async () => {
    await connect();

    setVisibility('hidden');
    for (let minute = 0; minute < 5; minute++) {
      freezePage(60_000);
      await vi.advanceTimersByTimeAsync(1_000);
    }
    expect(FakeSocket.all).toHaveLength(1);

    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('reemplaza el socket cuando vuelve la red', async () => {
    await connect();

    lastSocket().dieSilently();
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(1_000);

    expect(FakeSocket.all).toHaveLength(2);
  });

  it('no vuelve a conectar si se había desconectado a propósito (logout)', async () => {
    const ws = await connect();
    ws.disconnect();

    freezePage(60_000);
    setVisibility('visible');
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(20_000);

    expect(FakeSocket.all).toHaveLength(1);
  });

  it('reintenta si el token venció afuera y la red todavía no volvió', async () => {
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthStore);
    const session = {
      playerId: 'p1',
      username: 'juancho',
      accessToken: 'viejo',
      refreshToken: 'r1',
      accessTokenExpiresIn: 900,
      refreshTokenExpiresIn: 2_592_000,
    };
    auth.setSession(session);
    await connect();

    setVisibility('hidden');
    freezePage(20 * 60_000);
    lastSocket().dieWithCloseEvent();
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(100);
    http.expectOne('/api/auth/refresh').error(new ProgressEvent('error'));
    await vi.advanceTimersByTimeAsync(6_000);

    http.expectOne('/api/auth/refresh').flush({ ...session, accessToken: 'nuevo' });
    await vi.advanceTimersByTimeAsync(100);
    expect(FakeSocket.all).toHaveLength(2);
    expect(auth.accessToken()).toBe('nuevo');
  });

  it('la sala de espera se actualiza si el rival entró mientras no estabas', async () => {
    // El socket ya está conectado al entrar a la partida (lo abre la presencia al iniciar).
    await connect();
    const http = TestBed.inject(HttpTestingController);
    const match = TestBed.inject(MatchStateService);
    match.init('m1');
    http
      .expectOne((r) => r.url.endsWith('/matches/m1'))
      .flush({ matchId: 'm1', status: 'WAITING_FOR_PLAYERS', stateVersion: 1 });

    setVisibility('hidden');
    freezePage(60_000);
    lastSocket().dieWithCloseEvent();
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(10_000);

    const refetch = http.match((r) => r.url.endsWith('/matches/m1'));
    expect(refetch).toHaveLength(1);
    refetch[0].flush({ matchId: 'm1', status: 'IN_PROGRESS', stateVersion: 7 });
    expect(match.state()?.status).toBe('IN_PROGRESS');
  });
});
