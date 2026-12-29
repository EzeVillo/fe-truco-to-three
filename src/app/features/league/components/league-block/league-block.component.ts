import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import { CurrentLeagueLinkComponent } from '../current-league-link/current-league-link.component';

/**
 * Reemplaza a las opciones de juego mientras la liga no deja hacer otra cosa: explica
 * por qué y ofrece volver a ella. Avisa cuando el jugador queda libre.
 */
@Component({
  selector: 'app-league-block',
  standalone: true,
  imports: [CurrentLeagueLinkComponent],
  template: `
    <p class="league-block__reason">{{ reason() }}</p>
    <app-current-league-link />
  `,
  styleUrl: './league-block.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueBlockComponent {
  readonly reason = input.required<string>();
  readonly released = output<void>();

  constructor() {
    const presence = inject(PresenceCoordinatorService).presence;
    let wasInLeague = false;
    effect(() => {
      const inLeague = (presence()?.league ?? null) !== null;
      if (wasInLeague && !inLeague) {
        this.released.emit();
      }
      wasInLeague = inLeague;
    });
  }
}
