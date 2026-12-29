import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { StandingRow } from '../../utils/league-view';

@Component({
  selector: 'app-league-standings',
  standalone: true,
  imports: [],
  templateUrl: './league-standings.component.html',
  styleUrl: './league-standings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueStandingsComponent {
  readonly rows = input.required<StandingRow[]>();
}
