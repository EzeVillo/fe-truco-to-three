import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FIXTURE_STATUS } from '../../../../core/models/enums';
import type { LeagueFixture, LeagueMatchday } from '../../models/league.models';

/** Calendario: los cruces de cada fecha y quién queda libre. */
@Component({
  selector: 'app-league-matchdays',
  standalone: true,
  imports: [],
  templateUrl: './league-matchdays.component.html',
  styleUrl: './league-matchdays.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueMatchdaysComponent {
  readonly matchdays = input.required<LeagueMatchday[]>();
  readonly viewer = input<string | null>(null);

  isMine(fixture: LeagueFixture): boolean {
    const viewer = this.viewer();
    return viewer !== null && (fixture.playerOne === viewer || fixture.playerTwo === viewer);
  }

  statusLabel(fixture: LeagueFixture): string {
    switch (fixture.status) {
      case FIXTURE_STATUS.LIBRE:
        return 'Libre';
      case FIXTURE_STATUS.PENDING:
        return 'En juego';
      case FIXTURE_STATUS.SCHEDULED:
        return 'Por jugar';
      case FIXTURE_STATUS.FINISHED:
        if (fixture.winner === null) {
          return 'Terminada';
        }
        return fixture.winner === this.viewer() ? 'Ganaste' : `Ganó ${fixture.winner}`;
    }
  }
}
