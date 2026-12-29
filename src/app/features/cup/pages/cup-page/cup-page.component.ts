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
import { CupBracketComponent } from '../../components/cup-bracket/cup-bracket.component';
import { CupWaitingRoomComponent } from '../../components/cup-waiting-room/cup-waiting-room.component';
import { CupStateService } from '../../services/cup-state.service';
import { CupsApiService } from '../../services/cups-api.service';
import { roundInSentence, viewerCupTurn } from '../../utils/cup-view';

/** Una copa de principio a fin: sala de espera, cruces y resultado. */
@Component({
  selector: 'app-cup-page',
  standalone: true,
  imports: [
    BackButtonComponent,
    ChatPanelComponent,
    CupBracketComponent,
    CupWaitingRoomComponent,
    MatProgressSpinnerModule,
  ],
  providers: [CupStateService],
  templateUrl: './cup-page.component.html',
  styleUrl: './cup-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CupPageComponent implements OnInit {
  private readonly api = inject(CupsApiService);
  private readonly auth = inject(AuthStore);
  private readonly dialog = inject(MatDialog);
  private readonly navigationLock = inject(NavigationLockService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly cupState = inject(CupStateService);
  protected readonly chat = inject(ChatStore);

  readonly cup = this.cupState.state;
  readonly viewer = computed(() => displayNameOf(this.auth.username(), this.auth.playerId()));

  readonly isGuest = this.auth.isGuest;

  readonly starting = signal(false);
  readonly leaving = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly busy = computed(() => this.starting() || this.leaving());

  readonly title = computed(() => {
    const cup = this.cup();
    return cup ? `Copa de ${cup.host}` : 'Copa';
  });
  readonly loadError = computed(() => {
    const error = this.cupState.error();
    return error === null ? null : getErrorCopy('CUP_LOAD', error);
  });

  readonly phase = computed<'waiting' | 'playing' | 'finished' | null>(() => {
    switch (this.cup()?.status) {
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

  /** El chat existe sólo mientras se juega la copa; se abre desde el menú. */
  private readonly chatCupId = computed(() =>
    this.phase() === 'playing' ? (this.cup()?.cupId ?? null) : null,
  );

  readonly turn = computed(() => {
    const cup = this.cup();
    return cup && this.phase() === 'playing' ? viewerCupTurn(cup, this.viewer()) : null;
  });

  /** Se puede mirar a otros mientras no haya una partida propia esperando. */
  readonly canSpectate = computed(() => {
    const turn = this.turn();
    return turn !== null && turn.kind !== 'play';
  });

  readonly resultHeadline = computed(() => {
    const champion = this.cup()?.champion ?? null;
    if (champion === null) {
      return 'Terminó la copa';
    }
    return champion === this.viewer() ? 'Ganaste la copa' : `${champion} ganó la copa`;
  });

  protected readonly inSentence = roundInSentence;

  constructor() {
    inject(Title).setTitle('Copa — Truco a 3');
    effect(() => this.navigationLock.set(this.busy()));
    this.destroyRef.onDestroy(() => this.navigationLock.set(false));

    effect(() => {
      const cupId = this.chatCupId();
      untracked(() => (cupId === null ? this.chat.leave() : this.chat.enterCup(cupId)));
    });
    this.destroyRef.onDestroy(() => this.chat.leave());
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.actionError.set(null);
      this.cupState.start(params.get('cupId') ?? '');
    });
  }

  goToLobby(): void {
    if (!this.busy()) {
      void this.router.navigateByUrl('/lobby');
    }
  }

  goToCups(): void {
    void this.router.navigateByUrl('/lobby/cups');
  }

  goToMatch(matchId: string): void {
    void this.router.navigate(['/match', matchId]);
  }

  goToSpectate(matchId: string): void {
    void this.router.navigate(['/spectate', matchId]);
  }

  onStart(): void {
    const cup = this.cup();
    if (!cup || this.busy()) {
      return;
    }
    this.starting.set(true);
    this.actionError.set(null);
    this.api.startCup(cup.cupId).subscribe({
      next: () => {
        this.starting.set(false);
        this.cupState.refresh();
      },
      error: (error: unknown) => {
        this.starting.set(false);
        this.actionError.set(getErrorCopy('START_CUP', error));
        this.cupState.refresh();
      },
    });
  }

  onLeave(): void {
    const cup = this.cup();
    if (!cup || this.busy()) {
      return;
    }
    const isCreator = cup.participants.some((p) => p.creator && p.player === this.viewer());
    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data: {
          title: '¿Salir de la copa?',
          message: isCreator
            ? 'Como la creaste vos, se cancela para todos.'
            : 'Tu lugar queda libre para otra persona.',
          variant: 'destructive',
          confirmLabel: 'Salir de la copa',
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
          this.leave(cup.cupId);
        }
      });
  }

  private leave(cupId: string): void {
    this.leaving.set(true);
    this.actionError.set(null);
    this.api.leaveCup(cupId).subscribe({
      // `leaving` queda activo hasta irse: evita mostrar «se canceló» a quien la canceló.
      next: () => void this.router.navigateByUrl('/lobby/cups', { replaceUrl: true }),
      error: (error: unknown) => {
        this.leaving.set(false);
        this.actionError.set(getErrorCopy('LEAVE_CUP', error));
        this.cupState.refresh();
      },
    });
  }
}
