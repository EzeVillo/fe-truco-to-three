import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { VISIBILITY } from '../../../../core/models/enums';
import type { Visibility } from '../../../../core/models/enums';

/** Lo que se está creando: cambia el texto accesible. */
export type VisibilitySubject = 'partida' | 'liga' | 'copa';

const SUBJECT_LABEL: Record<VisibilitySubject, string> = {
  partida: 'Partida',
  liga: 'Liga',
  copa: 'Copa',
};

@Component({
  selector: 'app-visibility-selector',
  standalone: true,
  imports: [],
  templateUrl: './visibility-selector.component.html',
  styleUrl: './visibility-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisibilitySelectorComponent {
  readonly visibility = input<Visibility>(VISIBILITY.PRIVATE);
  /** Bloquea el cambio de visibilidad mientras hay una operación en curso. */
  readonly disabled = input<boolean>(false);
  readonly subject = input<VisibilitySubject>('partida');
  readonly visibilityChange = output<Visibility>();

  readonly options = computed(() => {
    const subject = SUBJECT_LABEL[this.subject()];
    return [
      {
        value: VISIBILITY.PRIVATE,
        label: 'Privada',
        ariaLabel: `${subject} privada, solo por código`,
      },
      {
        value: VISIBILITY.PUBLIC,
        label: 'Pública',
        ariaLabel: `${subject} pública, visible en el lobby`,
      },
    ];
  });

  select(value: Visibility): void {
    if (this.disabled()) {
      return;
    }
    this.visibilityChange.emit(value);
  }
}
