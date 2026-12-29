import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  type OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../../../../core/auth/auth.store';
import { TOURNAMENT_STATUS } from '../../../../core/models/enums';
import { NavigationLockService } from '../../../../core/services/navigation-lock.service';
import { BackButtonComponent } from '../../../../shared/components/back-button';
import {
  ConfirmDialogComponent,
  type ConfirmDialogData,
} from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { getErrorCopy } from '../../../../shared/error-copy/error-copy';
import { displayNameOf } from '../../../../shared/utils/display-name';
import { ChatPanelComponent } from '../../../chat/components/chat-panel/chat-panel.component';
import { ChatStore } from '../../../chat/services/chat.store';
import { LeagueMatchdaysComponent } from '../../components/league-matchdays/league-matchdays.component';
import { LeagueStandingsComponent } from '../../components/league-standings/league-standings.component';
import { LeagueWaitingRoomComponent } from '../../components/league-waiting-room/league-waiting-room.component';
import { LeagueStateService } from '../../services/league-state.service';
import { LeaguesApiService } from '../../services/leagues-api.service';
import { joinNames, standingRows, viewerTurn } from '../../utils/league-view';

/** Una liga de principio a fin: sala de espera, tabla con fechas y resultado. */
@Component({
  selector: 'app-league-page',
  standalone: true,
  imports: [
    BackButtonComponent,
    ChatPanelComponent,
    LeagueMatchdaysComponent,
    LeagueStandingsComponent,
    LeagueWaitingRoomComponent,
    MatProgressSpinnerModule,
  ],
  providers: [LeagueStateService],
  templateUrl: './league-page.component.html',
  styleUrl: './league-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaguePageComponent implements OnInit {
  private readonly api = inject(LeaguesApiService);
  private readonly auth = inject(AuthStore);
  private readonly dialog = inject(MatDialog);
  private readonly navigationLock = inject(NavigationLockService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly leagueState = inject(LeagueStateService);
  protected readonly chat = inject(ChatStore);

  readonly league = this.leagueState.state;
  readonly viewer = computed(() => displayNameOf(this.auth.username(), this.auth.playerId()));

  readonly isGuest = this.auth.isGuest;

  readonly starting = signal(false);
  readonly leaving = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly busy = computed(() => this.starting() || this.leaving());

  readonly title = computed(() => {
    const league = this.league();
    return league ? `Liga de ${league.host}` : 'Liga';
  });
  readonly loadError = computed(() => {
    const error = this.leagueState.error();
    return error === null ? null : getErrorCopy('LEAGUE_LOAD', error);
  });

  readonly phase = computed<'waiting' | 'playing' | 'finished' | null>(() => {
    switch (this.league()?.status) {
      case TOURNAMENT_STATUS.WAITING_FOR_PLAYERS:
      case TOURNAMENT_STATUS.WAITING_FOR_START:
        return 'waiting';
      case TOURNAMENT_STATUS.IN_PROGRESS:
        return 'playing';
      case TOURNAMENT_STATUS.FINISHED:
        return 'finished';
      default:
        return null;
    }
  });

  /** El chat existe sólo mientras se juega la liga; se abre desde el menú. */
  private readonly chatLeagueId = computed(() =>
    this.phase() === 'playing' ? (this.league()?.leagueId ?? null) : null,
  );

  readonly rows = computed(() => {
    const league = this.league();
    return league ? standingRows(league, this.viewer()) : [];
  });
  readonly turn = computed(() => {
    const league = this.league();
    return league && this.phase() === 'playing' ? viewerTurn(league, this.viewer()) : null;
  });

  /** Se puede mirar a otros mientras no haya una partida propia esperando. */
  readonly canSpectate = computed(() => {
    const turn = this.turn();
    return turn !== null && turn.kind !== 'play';
  });

  readonly resultHeadline = computed(() => {
    const winners = this.league()?.winners ?? [];
    const viewer = this.viewer();
    const viewerWon = viewer !== null && winners.includes(viewer);
    if (winners.length === 0) {
      return 'Terminó la liga';
    }
    if (winners.length === 1) {
      return viewerWon ? 'Ganaste la liga' : `${winners[0]} ganó la liga`;
    }
    return viewerWon
      ? `Compartís el primer puesto con ${joinNames(winners.filter((name) => name !== viewer))}`
      : `${joinNames(winners)} comparten el primer puesto`;
  });

  constructor() {
    inject(Title).setTitle('Liga — Truco a 3');
    effect(() => this.navigationLock.set(this.busy()));
    this.destroyRef.onDestroy(() => this.navigationLock.set(false));

    effect(() => {
      const leagueId = this.chatLeagueId();
      untracked(() => (leagueId === null ? this.chat.leave() : this.chat.enterLeague(leagueId)));
    });
    this.destroyRef.onDestroy(() => this.chat.leave());
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.actionError.set(null);
      this.leagueState.start(params.get('leagueId') ?? '');
    });
  }

  goToLobby(): void {
    if (!this.busy()) {
      void this.router.navigateByUrl('/lobby');
    }
  }

  goToLeagues(): void {
    void this.router.navigateByUrl('/lobby/leagues');
  }

  goToMatch(matchId: string): void {
    void this.router.navigate(['/match', matchId]);
  }

  goToSpectate(matchId: string): void {
    void this.router.navigate(['/spectate', matchId]);
  }

  onStart(): void {
    const league = this.league();
    if (!league || this.busy()) {
      return;
    }
    this.starting.set(true);
    this.actionError.set(null);
    this.api.startLeague(league.leagueId).subscribe({
      next: () => {
        this.starting.set(false);
        this.leagueState.refresh();
      },
      error: (error: unknown) => {
        this.starting.set(false);
        this.actionError.set(getErrorCopy('START_LEAGUE', error));
        this.leagueState.refresh();
      },
    });
  }

  onLeave(): void {
    const league = this.league();
    if (!league || this.busy()) {
      return;
    }
    const isCreator = league.participants.some((p) => p.creator && p.player === this.viewer());
    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data: {
          title: '¿Salir de la liga?',
          message: isCreator
            ? 'Como la creaste vos, se cancela para todos.'
            : 'Tu lugar queda libre para otra persona.',
          variant: 'destructive',
          confirmLabel: 'Salir de la liga',
          cancelLabel: 'Quedarme',
        },
        panelClass: 't3-confirm-dialog',
        backdropClass: 't3-confirm-backdrop',
        autoFocus: 'button',
        restoreFocus: true,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed === true) {
          this.leave(league.leagueId);
        }
      });
  }

  private leave(leagueId: string): void {
    this.leaving.set(true);
    this.actionError.set(null);
    this.api.leaveLeague(leagueId).subscribe({
      // `leaving` queda activo hasta irse: evita mostrar «se canceló» a quien la canceló.
      next: () => void this.router.navigateByUrl('/lobby/leagues', { replaceUrl: true }),
      error: (error: unknown) => {
        this.leaving.set(false);
        this.actionError.set(getErrorCopy('LEAVE_LEAGUE', error));
        this.leagueState.refresh();
      },
    });
  }
}
