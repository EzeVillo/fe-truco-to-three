import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import type { PublicLobbyStatus } from '../../../../shared/public-lobby/public-lobby.types';
import type { PublicCupLobbyItem } from '../../models/cup.models';

/** Copas públicas que todavía esperan jugadores. */
@Component({
  selector: 'app-public-cup-list',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  templateUrl: './public-cup-list.component.html',
  styleUrl: './public-cup-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicCupListComponent {
  readonly items = input.required<PublicCupLobbyItem[]>();
  readonly status = input.required<PublicLobbyStatus>();
  readonly hasMore = input<boolean>(false);
  /** Copa a la que se está sumando. */
  readonly joiningId = input<string | null>(null);
  /** Hay otra operación de la página en curso. */
  readonly disabled = input<boolean>(false);
  /** Copa en la que ya está anotado el jugador. */
  readonly ownCupId = input<string | null>(null);

  readonly act = output<PublicCupLobbyItem>();
  readonly loadMore = output<void>();
  readonly retry = output<void>();

  readonly isLoading = computed(() => this.status() === 'loading');

  formatLabel({ setsToPlay }: PublicCupLobbyItem): string {
    return setsToPlay === 1 ? 'Partidas a 1 set' : `Partidas al mejor de ${setsToPlay} sets`;
  }

  actionLabel(item: PublicCupLobbyItem): string {
    if (this.joiningId() === item.cupId) {
      return 'Entrando…';
    }
    return this.isOwn(item) ? 'Ir a tu copa' : 'Sumarme';
  }

  isOwn(item: PublicCupLobbyItem): boolean {
    return item.cupId === this.ownCupId();
  }

  /** Sin código no hay cómo sumarse; a la propia se entra igual. */
  canAct(item: PublicCupLobbyItem): boolean {
    return (
      !this.disabled() && this.joiningId() === null && (this.isOwn(item) || item.joinCode !== null)
    );
  }
}
