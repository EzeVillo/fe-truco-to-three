import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  type OnInit,
} from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { VISIBILITY, type Visibility } from '../../../../core/models/enums';
import {
  DEFAULT_MATCH_FORMAT,
  matchFormatToSetsToPlay,
  type MatchFormat,
} from '../../../../core/models/match.models';
import { NavigationLockService } from '../../../../core/services/navigation-lock.service';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import { BackButtonComponent } from '../../../../shared/components/back-button';
import { getErrorCopy, tournamentBlockOf } from '../../../../shared/error-copy/error-copy';
import { joinTargetRoute } from '../../../../shared/utils/join-target';
import { MatchFormatSelectorComponent } from '../../../lobby/components/match-format-selector/match-format-selector.component';
import { VisibilitySelectorComponent } from '../../../lobby/components/visibility-selector/visibility-selector.component';
import { MatchesApiService } from '../../../lobby/services/matches-api.service';
import { CurrentTournamentLinkComponent } from '../../../tournament/components/current-tournament-link/current-tournament-link.component';
import { PlayerCountSelectorComponent } from '../../../tournament/components/player-count-selector/player-count-selector.component';
import { TournamentBlockComponent } from '../../../tournament/components/tournament-block/tournament-block.component';
import { PublicCupListComponent } from '../../components/public-cup-list/public-cup-list.component';
import {
  DEFAULT_CUP_PLAYERS,
  MAX_CUP_PLAYERS,
  MIN_CUP_PLAYERS,
  type PublicCupLobbyItem,
} from '../../models/cup.models';
import { CupsApiService } from '../../services/cups-api.service';
import { PublicCupLobbyStore } from '../../services/public-cup-lobby.store';

/** Copas: sumarse a una abierta, entrar con código o crear la propia. */
@Component({
  selector: 'app-cups-lobby-page',
  standalone: true,
  imports: [
    BackButtonComponent,
    CurrentTournamentLinkComponent,
    MatProgressSpinnerModule,
    MatchFormatSelectorComponent,
    PlayerCountSelectorComponent,
    PublicCupListComponent,
    TournamentBlockComponent,
    VisibilitySelectorComponent,
  ],
  providers: [PublicCupLobbyStore],
  templateUrl: './cups-lobby-page.component.html',
  styleUrl: './cups-lobby-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CupsLobbyPageComponent implements OnInit {
  private readonly cupsApi = inject(CupsApiService);
  private readonly matchesApi = inject(MatchesApiService);
  private readonly navigationLock = inject(NavigationLockService);
  private readonly presence = inject(PresenceCoordinatorService).presence;
  private readonly router = inject(Router);
  protected readonly lobby = inject(PublicCupLobbyStore);

  /** El backend no deja listar, crear ni sumarse mientras otro torneo tenga ocupado al jugador. */
  readonly block = computed(() => tournamentBlockOf(this.lobby.error()));
  readonly ownCupId = computed(() => this.presence()?.cup?.id ?? null);

  readonly joiningId = signal<string | null>(null);
  readonly publicError = signal<string | null>(null);

  readonly minPlayers = MIN_CUP_PLAYERS;
  readonly maxPlayers = MAX_CUP_PLAYERS;
  readonly numberOfPlayers = signal<number>(DEFAULT_CUP_PLAYERS);
  readonly matchFormat = signal<MatchFormat>(DEFAULT_MATCH_FORMAT);
  readonly visibility = signal<Visibility>(VISIBILITY.PRIVATE);
  readonly creating = signal(false);
  readonly createError = signal<string | null>(null);
  readonly isPublicCreate = computed(() => this.visibility() === VISIBILITY.PUBLIC);

  readonly joinCodeInput = signal('');
  readonly joining = signal(false);
  readonly joinError = signal<string | null>(null);

  /** Una operación en vuelo bloquea toda la página: no se crean ni se cruzan flujos. */
  readonly busy = computed(() => this.creating() || this.joining() || this.joiningId() !== null);
  readonly canJoin = computed(() => !this.busy() && this.joinCodeInput().trim().length > 0);

  constructor() {
    inject(Title).setTitle('Copas — Truco a 3');
    effect(() => this.navigationLock.set(this.busy()));
    inject(DestroyRef).onDestroy(() => this.navigationLock.set(false));
  }

  ngOnInit(): void {
    this.lobby.start();
  }

  goBack(): void {
    if (!this.busy()) {
      void this.router.navigateByUrl('/lobby');
    }
  }

  onActPublic(item: PublicCupLobbyItem): void {
    if (this.busy()) {
      return;
    }
    if (item.cupId === this.ownCupId()) {
      void this.router.navigate(['/cup', item.cupId]);
      return;
    }
    if (item.joinCode === null) {
      return;
    }
    this.joiningId.set(item.cupId);
    this.publicError.set(null);
    this.join(item.joinCode, this.publicError, () => this.joiningId.set(null));
  }

  onJoinCodeInput(value: string): void {
    this.joinCodeInput.set(value);
    this.joinError.set(null);
  }

  onJoinByCode(): void {
    if (!this.canJoin()) {
      return;
    }
    this.joining.set(true);
    this.joinError.set(null);
    this.join(this.joinCodeInput().trim(), this.joinError, () => this.joining.set(false));
  }

  onCreate(): void {
    if (this.busy()) {
      return;
    }
    this.creating.set(true);
    this.createError.set(null);
    this.cupsApi
      .createCup({
        numberOfPlayers: this.numberOfPlayers(),
        setsToPlay: matchFormatToSetsToPlay(this.matchFormat()),
        visibility: this.visibility(),
      })
      .subscribe({
        next: ({ cupId }) => {
          this.creating.set(false);
          void this.router.navigate(['/cup', cupId]);
        },
        error: (error: unknown) => {
          this.creating.set(false);
          this.createError.set(getErrorCopy('CREATE_CUP', error));
        },
      });
  }

  private join(code: string, errorCopy: { set(value: string): void }, settled: () => void): void {
    this.matchesApi.joinByCode(code).subscribe({
      next: (target) => {
        settled();
        // Los códigos son comunes: si era de una partida, igual quedó sentado en ella.
        void this.router.navigate(joinTargetRoute(target));
      },
      error: (error: unknown) => {
        settled();
        errorCopy.set(getErrorCopy('JOIN_CUP', error));
      },
    });
  }
}
