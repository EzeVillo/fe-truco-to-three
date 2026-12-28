import { ChangeDetectionStrategy, Component, input } from '@angular/core';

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
  readonly slots = [1, 2, 3] as const;
}
