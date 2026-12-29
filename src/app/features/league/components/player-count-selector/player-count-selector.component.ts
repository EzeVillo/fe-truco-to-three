import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  DEFAULT_LEAGUE_PLAYERS,
  MAX_LEAGUE_PLAYERS,
  MIN_LEAGUE_PLAYERS,
} from '../../models/league.models';

@Component({
  selector: 'app-player-count-selector',
  standalone: true,
  imports: [],
  templateUrl: './player-count-selector.component.html',
  styleUrl: './player-count-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerCountSelectorComponent {
  readonly count = input<number>(DEFAULT_LEAGUE_PLAYERS);
  readonly disabled = input<boolean>(false);
  readonly countChange = output<number>();

  readonly options = Array.from(
    { length: MAX_LEAGUE_PLAYERS - MIN_LEAGUE_PLAYERS + 1 },
    (_, index) => MIN_LEAGUE_PLAYERS + index,
  );

  select(value: number): void {
    if (!this.disabled()) {
      this.countChange.emit(value);
    }
  }
}
