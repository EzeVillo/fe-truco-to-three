import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import type { PublicLobbyStatus } from '../../../../shared/public-lobby/public-lobby.types';
import type { PublicLeagueLobbyItem } from '../../models/league.models';

/** Ligas públicas que todavía esperan jugadores. */
@Component({
  selector: 'app-public-league-list',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  templateUrl: './public-league-list.component.html',
  styleUrl: './public-league-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLeagueListComponent {
  readonly items = input.required<PublicLeagueLobbyItem[]>();
  readonly status = input.required<PublicLobbyStatus>();
  readonly hasMore = input<boolean>(false);
  /** Liga a la que se está sumando. */
  readonly joiningId = input<string | null>(null);
  /** Hay otra operación de la página en curso. */
  readonly disabled = input<boolean>(false);
  /** Liga en la que ya está anotado el jugador. */
  readonly ownLeagueId = input<string | null>(null);

  readonly act = output<PublicLeagueLobbyItem>();
  readonly loadMore = output<void>();
  readonly retry = output<void>();

  readonly isLoading = computed(() => this.status() === 'loading');

  formatLabel({ setsToPlay }: PublicLeagueLobbyItem): string {
    return setsToPlay === 1 ? 'Partidas a 1 set' : `Partidas al mejor de ${setsToPlay} sets`;
  }

  actionLabel(item: PublicLeagueLobbyItem): string {
    if (this.joiningId() === item.leagueId) {
      return 'Entrando…';
    }
    return this.isOwn(item) ? 'Ir a tu liga' : 'Sumarme';
  }

  isOwn(item: PublicLeagueLobbyItem): boolean {
    return item.leagueId === this.ownLeagueId();
  }

  /** Sin código no hay cómo sumarse; a la propia se entra igual. */
  canAct(item: PublicLeagueLobbyItem): boolean {
    return (
      !this.disabled() && this.joiningId() === null && (this.isOwn(item) || item.joinCode !== null)
    );
  }
}
