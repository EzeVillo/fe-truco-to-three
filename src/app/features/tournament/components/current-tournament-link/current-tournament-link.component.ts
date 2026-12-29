import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TOURNAMENT_STATUS } from '../../../../core/models/enums';
import type { PresenceTournament } from '../../../../core/models/presence.models';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import { NavPendingDirective } from '../../../../shared/directives/nav-pending.directive';
import { TOURNAMENT_NOUN, tournamentRoute, type TournamentType } from '../../utils/tournament';

const PLAYING_DETAIL: Record<TournamentType, string> = {
  LEAGUE: 'Se está jugando. Mirá la tabla y las fechas',
  CUP: 'Se está jugando. Mirá cómo van los cruces',
};

/**
 * Vuelve a la liga o copa en la que está anotado el jugador. Sin ninguna, no muestra
 * nada; pueden ser las dos: quien quedó afuera de una copa ya puede anotarse en una liga.
 */
@Component({
  selector: 'app-current-tournament-link',
  standalone: true,
  imports: [RouterLink, NavPendingDirective],
  templateUrl: './current-tournament-link.component.html',
  styleUrl: './current-tournament-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrentTournamentLinkComponent {
  private readonly presence = inject(PresenceCoordinatorService).presence;

  /** Muestra sólo la liga o sólo la copa; null, cualquiera de las dos. */
  readonly only = input<TournamentType | null>(null);

  readonly tournaments = computed(() => {
    const presence = this.presence();
    const only = this.only();
    const current: [TournamentType, PresenceTournament | null | undefined][] = [
      ['LEAGUE', presence?.league],
      ['CUP', presence?.cup],
    ];
    return current.flatMap(([type, tournament]) =>
      tournament && (only === null || only === type)
        ? [
            {
              type,
              route: tournamentRoute({ type, id: tournament.id }),
              title: `Volver a tu ${TOURNAMENT_NOUN[type]}`,
              detail: detailOf(type, tournament),
            },
          ]
        : [],
    );
  });
}

function detailOf(type: TournamentType, { status }: PresenceTournament): string {
  switch (status) {
    case TOURNAMENT_STATUS.IN_PROGRESS:
      return PLAYING_DETAIL[type];
    case TOURNAMENT_STATUS.WAITING_FOR_START:
      return 'Ya están todos, falta que empiece';
    default:
      return 'Esperando jugadores';
  }
}
