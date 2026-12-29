import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Cupo de una liga o copa: un botón por cada cantidad entre `min` y `max`. */
@Component({
  selector: 'app-player-count-selector',
  standalone: true,
  imports: [],
  templateUrl: './player-count-selector.component.html',
  styleUrl: './player-count-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerCountSelectorComponent {
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  readonly count = input.required<number>();
  readonly disabled = input<boolean>(false);
  readonly countChange = output<number>();

  readonly options = computed(() =>
    Array.from({ length: this.max() - this.min() + 1 }, (_, index) => this.min() + index),
  );

  select(value: number): void {
    if (!this.disabled()) {
      this.countChange.emit(value);
    }
  }
}
