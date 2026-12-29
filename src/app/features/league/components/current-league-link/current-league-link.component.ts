import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATUS } from '../../../../core/models/enums';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import { NavPendingDirective } from '../../../../shared/directives/nav-pending.directive';

/** Vuelve a la liga en la que está anotado el jugador. Sin liga, no muestra nada. */
@Component({
  selector: 'app-current-league-link',
  standalone: true,
  imports: [RouterLink, NavPendingDirective],
  templateUrl: './current-league-link.component.html',
  styleUrl: './current-league-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrentLeagueLinkComponent {
  private readonly presence = inject(PresenceCoordinatorService).presence;

  readonly league = computed(() => this.presence()?.league ?? null);
  readonly detail = computed(() => {
    switch (this.league()?.status) {
      case LEAGUE_STATUS.IN_PROGRESS:
        return 'Se está jugando. Mirá la tabla y las fechas';
      case LEAGUE_STATUS.WAITING_FOR_START:
        return 'Ya están todos, falta que empiece';
      default:
        return 'Esperando jugadores';
    }
  });
}
