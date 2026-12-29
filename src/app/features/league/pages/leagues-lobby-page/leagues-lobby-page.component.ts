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
import { PublicLeagueListComponent } from '../../components/public-league-list/public-league-list.component';
import {
  DEFAULT_LEAGUE_PLAYERS,
  MAX_LEAGUE_PLAYERS,
  MIN_LEAGUE_PLAYERS,
  type PublicLeagueLobbyItem,
} from '../../models/league.models';
import { LeaguesApiService } from '../../services/leagues-api.service';
import { PublicLeagueLobbyStore } from '../../services/public-league-lobby.store';

/** Ligas: sumarse a una abierta, entrar con código o crear la propia. */
@Component({
  selector: 'app-leagues-lobby-page',
  standalone: true,
  imports: [
    BackButtonComponent,
    CurrentTournamentLinkComponent,
    MatProgressSpinnerModule,
    MatchFormatSelectorComponent,
    PlayerCountSelectorComponent,
    PublicLeagueListComponent,
    TournamentBlockComponent,
    VisibilitySelectorComponent,
  ],
  providers: [PublicLeagueLobbyStore],
  templateUrl: './leagues-lobby-page.component.html',
  styleUrl: './leagues-lobby-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaguesLobbyPageComponent implements OnInit {
  private readonly leaguesApi = inject(LeaguesApiService);
  private readonly matchesApi = inject(MatchesApiService);
  private readonly navigationLock = inject(NavigationLockService);
  private readonly presence = inject(PresenceCoordinatorService).presence;
  private readonly router = inject(Router);
  protected readonly lobby = inject(PublicLeagueLobbyStore);

  /** El backend no deja listar, crear ni sumarse mientras otro torneo tenga ocupado al jugador. */
  readonly block = computed(() => tournamentBlockOf(this.lobby.error()));
  readonly ownLeagueId = computed(() => this.presence()?.league?.id ?? null);

  readonly joiningId = signal<string | null>(null);
  readonly publicError = signal<string | null>(null);

  readonly minPlayers = MIN_LEAGUE_PLAYERS;
  readonly maxPlayers = MAX_LEAGUE_PLAYERS;
  readonly numberOfPlayers = signal<number>(DEFAULT_LEAGUE_PLAYERS);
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
    inject(Title).setTitle('Ligas — Truco a 3');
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

  onActPublic(item: PublicLeagueLobbyItem): void {
    if (this.busy()) {
      return;
    }
    if (item.leagueId === this.ownLeagueId()) {
      void this.router.navigate(['/league', item.leagueId]);
      return;
    }
    if (item.joinCode === null) {
      return;
    }
    this.joiningId.set(item.leagueId);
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
    this.leaguesApi
      .createLeague({
        numberOfPlayers: this.numberOfPlayers(),
        setsToPlay: matchFormatToSetsToPlay(this.matchFormat()),
        visibility: this.visibility(),
      })
      .subscribe({
        next: ({ leagueId }) => {
          this.creating.set(false);
          void this.router.navigate(['/league', leagueId]);
        },
        error: (error: unknown) => {
          this.creating.set(false);
          this.createError.set(getErrorCopy('CREATE_LEAGUE', error));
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
        errorCopy.set(getErrorCopy('JOIN_LEAGUE', error));
      },
    });
  }
}
