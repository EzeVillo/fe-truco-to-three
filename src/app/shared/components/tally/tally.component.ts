import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Tanteador de fósforos: uno por punto. Con 3 se cierra el triángulo y se gana; si el
 * puntaje se pasa, un cuarto fósforo quemado lo cruza y el triángulo se apaga.
 * Es decorativo: quien lo usa debe decir el puntaje en texto.
 */
@Component({
  selector: 'app-tally',
  standalone: true,
  templateUrl: './tally.component.html',
  styleUrl: './tally.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TallyComponent {
  readonly points = input.required<number>();
  /** `detailed` usa el dibujo con tinta y veta, que se empasta por debajo de unos 90 px. */
  readonly detailed = input(false);

  readonly source = computed(() => (this.detailed() ? 'logo.svg' : 'icon.svg'));
  readonly viewBox = computed(() => (this.detailed() ? '0 0 300 284' : '22 20 276 280'));
  readonly slots = [1, 2, 3] as const;
}
