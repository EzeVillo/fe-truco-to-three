import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import type { TournamentBlock } from '../../utils/tournament';
import { CurrentTournamentLinkComponent } from '../current-tournament-link/current-tournament-link.component';

/**
 * Reemplaza a las opciones de juego mientras una liga o copa no deja hacer otra cosa:
 * explica por qué y ofrece volver a ella. Avisa cuando el jugador queda libre.
 */
@Component({
  selector: 'app-tournament-block',
  standalone: true,
  imports: [CurrentTournamentLinkComponent],
  template: `
    <p class="tournament-block__reason">{{ block().reason }}</p>
    <app-current-tournament-link [only]="block().type" />
  `,
  styleUrl: './tournament-block.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentBlockComponent {
  readonly block = input.required<TournamentBlock>();
  readonly released = output<void>();

  constructor() {
    const presence = inject(PresenceCoordinatorService).presence;
    let wasIn = false;
    effect(() => {
      const current = this.block().type === 'LEAGUE' ? presence()?.league : presence()?.cup;
      const isIn = (current ?? null) !== null;
      if (wasIn && !isIn) {
        this.released.emit();
      }
      wasIn = isIn;
    });
  }
}
