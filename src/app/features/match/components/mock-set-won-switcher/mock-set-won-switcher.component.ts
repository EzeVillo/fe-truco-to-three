import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type SetWonMockKey =
  | 'set-won-first'
  | 'set-won-tie'
  | 'set-lost-intermediate'
  | 'set-won-decisive'
  | 'set-won-single'
  | 'set-lost-decisive';

const OPTIONS: { key: SetWonMockKey; label: string }[] = [
  { key: 'set-won-first', label: 'Set ganado: 1–0 (mejor de 3)' },
  { key: 'set-won-tie', label: 'Set ganado: Empata la partida 1–1' },
  { key: 'set-lost-intermediate', label: 'Set perdido: 0–1 (mejor de 3)' },
  { key: 'set-won-decisive', label: 'Set ganado: Partida definida 2–1' },
  { key: 'set-won-single', label: 'Set ganado: Un solo set' },
  { key: 'set-lost-decisive', label: 'Partida perdida: 1–2 (mejor de 3)' },
];

@Component({
  selector: 'app-mock-set-won-switcher',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mock-set-won-switcher.component.html',
  styleUrl: './mock-set-won-switcher.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MockSetWonSwitcherComponent {
  readonly options = OPTIONS;
  readonly selected = output<SetWonMockKey>();

  select(key: SetWonMockKey): void {
    this.selected.emit(key);
  }
}
