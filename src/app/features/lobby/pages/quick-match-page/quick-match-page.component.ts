import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import type { Subscription } from 'rxjs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  DEFAULT_MATCH_FORMAT,
  MATCH_FORMAT_LABELS,
  matchFormatToSetsToPlay,
} from '../../../../core/models/match.models';
import type { QuickMatchResponse, MatchFormat } from '../../../../core/models/match.models';
import { WebSocketService } from '../../../../core/services/websocket.service';
import { BackButtonComponent } from '../../../../shared/components/back-button';
import { getErrorCopy } from '../../../../shared/error-copy/error-copy';
import type { MatchWsEvent } from '../../../match/models/match-ws-events';
import { MatchFormatSelectorComponent } from '../../components/match-format-selector/match-format-selector.component';
import { MatchesApiService } from '../../services/matches-api.service';
import { NavigationLockService } from '../../../../core/services/navigation-lock.service';

type QuickMatchUiState = 'idle' | 'submitting' | 'searching' | 'cancelling' | 'matched' | 'error';

@Component({
  selector: 'app-quick-match-page',
  standalone: true,
  imports: [DatePipe, BackButtonComponent, MatProgressSpinnerModule, MatchFormatSelectorComponent],
  templateUrl: './quick-match-page.component.html',
  styleUrl: './quick-match-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickMatchPageComponent {
  private readonly api = inject(MatchesApiService);
  private readonly router = inject(Router);
  private readonly webSocket = inject(WebSocketService);
  private readonly navigationLock = inject(NavigationLockService);

  private resumeSub: Subscription | null = null;

  readonly matchFormat = signal<MatchFormat>(DEFAULT_MATCH_FORMAT);
  readonly state = signal<QuickMatchUiState>('idle');
  readonly enqueuedAt = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly selectedFormatLabel = computed(() => MATCH_FORMAT_LABELS[this.matchFormat()]);
  readonly canSearch = computed(() => {
    const current = this.state();
    return current === 'idle' || current === 'error';
  });
  readonly isBusy = computed(() => {
    const current = this.state();
    return current === 'submitting' || current === 'cancelling' || current === 'matched';
  });

  constructor() {
    inject(Title).setTitle('Partida rápida — Truco a 3');
    this.webSocket.connect();
    this.webSocket
      .subscribe<MatchWsEvent>('/user/queue/match')
      .pipe(takeUntilDestroyed())
      .subscribe((event) => this.onMatchEvent(event));

    this.webSocket.connected.pipe(takeUntilDestroyed()).subscribe((isConnected) => {
      if (isConnected && this.state() === 'searching') {
        this.resumeSearch();
      }
    });
    inject(DestroyRef).onDestroy(() => this.resumeSub?.unsubscribe());

    // Bloquea el logo del header durante el envío/cancelación (POST en vuelo).
    // La espera larga ('searching') ya la cubre la presencia del backend.
    effect(() => this.navigationLock.set(this.isBusy()));
    inject(DestroyRef).onDestroy(() => this.navigationLock.set(false));
  }

  onChangeFormat(format: MatchFormat): void {
    this.matchFormat.set(format);
    this.error.set(null);
  }

  onSearch(): void {
    if (!this.canSearch()) {
      return;
    }

    this.state.set('submitting');
    this.error.set(null);

    this.api
      .enterQuickMatch({
        setsToPlay: matchFormatToSetsToPlay(this.matchFormat()),
      })
      .subscribe({
        next: (response) => this.handleQuickMatchResponse(response),
        error: (err: unknown) => {
          console.error('[QuickMatchPage] error buscando rival', err);
          this.error.set(getErrorCopy('QUICK_MATCH', err));
          this.state.set('error');
        },
      });
  }

  cancelSearch(navigateAfterCancel = false): void {
    if (this.state() !== 'searching') {
      if (navigateAfterCancel) {
        void this.router.navigateByUrl('/lobby');
      }
      return;
    }

    this.resumeSub?.unsubscribe();
    this.state.set('cancelling');
    this.error.set(null);

    this.api.cancelQuickMatch().subscribe({
      next: () => {
        this.enqueuedAt.set(null);
        this.state.set('idle');
        if (navigateAfterCancel) {
          void this.router.navigateByUrl('/lobby');
        }
      },
      error: (err: unknown) => {
        console.error('[QuickMatchPage] error cancelando busqueda', err);
        this.error.set(getErrorCopy('QUICK_MATCH', err));
        this.state.set('error');
      },
    });
  }

  goBack(): void {
    if (this.state() === 'searching') {
      this.cancelSearch(true);
      return;
    }

    void this.router.navigateByUrl('/lobby');
  }

  /**
   * El backend saca de la cola a quien se desconecta. Al reconectar volvemos a
   * entrar; si seguíamos en la cola, el pedido devuelve la búsqueda vigente.
   */
  private resumeSearch(): void {
    this.resumeSub?.unsubscribe();
    this.resumeSub = this.api
      .enterQuickMatch({ setsToPlay: matchFormatToSetsToPlay(this.matchFormat()) })
      .subscribe({
        next: (response) => this.handleQuickMatchResponse(response),
        error: (err: unknown) => {
          console.error('[QuickMatchPage] error retomando la búsqueda', err);
          this.error.set(getErrorCopy('QUICK_MATCH', err));
          this.state.set('error');
        },
      });
  }

  private handleQuickMatchResponse(response: QuickMatchResponse): void {
    this.enqueuedAt.set(response.enqueuedAt);

    if (response.status === 'MATCHED' && response.matchId) {
      this.navigateToMatch(response.matchId);
      return;
    }

    this.state.set('searching');
  }

  private onMatchEvent(event: MatchWsEvent): void {
    if (this.state() !== 'searching') {
      return;
    }

    if (event.eventType !== 'SET_STARTED' || !event.matchId) {
      return;
    }

    this.navigateToMatch(event.matchId);
  }

  private navigateToMatch(matchId: string): void {
    this.state.set('matched');
    void this.router.navigate(['/match', matchId]);
  }
}
