import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DEFAULT_MATCH_FORMAT, MATCH_FORMAT_LABELS } from '../../../../core/models/match.models';
import type { MatchFormat } from '../../../../core/models/match.models';

const ARIA_LABELS: Record<MatchFormat, string> = {
  BEST_OF_1: 'Mejor de 1 set',
  BEST_OF_3: 'Mejor de 3 sets',
  BEST_OF_5: 'Mejor de 5 sets',
};

const ORDER: MatchFormat[] = ['BEST_OF_1', 'BEST_OF_3', 'BEST_OF_5'];

@Component({
  selector: 'app-match-format-selector',
  standalone: true,
  imports: [],
  templateUrl: './match-format-selector.component.html',
  styleUrl: './match-format-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchFormatSelectorComponent {
  readonly format = input<MatchFormat>(DEFAULT_MATCH_FORMAT);
  /** Bloquea el cambio de formato mientras hay una operación en curso (crear partida, buscar rival). */
  readonly disabled = input<boolean>(false);
  readonly formatChange = output<MatchFormat>();

  readonly options = ORDER.map((value) => ({
    value,
    label: MATCH_FORMAT_LABELS[value],
    ariaLabel: ARIA_LABELS[value],
  }));

  select(value: MatchFormat): void {
    if (this.disabled()) {
      return;
    }
    this.formatChange.emit(value);
  }
}
