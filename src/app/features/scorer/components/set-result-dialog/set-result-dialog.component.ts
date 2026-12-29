import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TallyComponent } from '../../../../shared/components/tally/tally.component';
import type { SetResult } from '../../models/scorer.models';

export type SetResultAction = 'next-set' | 'rematch' | 'new-match' | 'undo';

/** Cartel de fin de set o de partida del anotador. */
@Component({
  selector: 'app-set-result-dialog',
  standalone: true,
  imports: [MatDialogModule, TallyComponent],
  templateUrl: './set-result-dialog.component.html',
  styleUrl: './set-result-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetResultDialogComponent {
  readonly result = inject<SetResult>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<SetResultDialogComponent, SetResultAction>>(MatDialogRef);

  readonly title = this.buildTitle();
  readonly reason = this.buildReason();

  close(action: SetResultAction): void {
    this.dialogRef.close(action);
  }

  private buildTitle(): string {
    const { winner, matchFinished } = this.result;
    if (matchFinished) {
      return winner === 'us' ? '¡Ganamos la partida!' : 'Ganaron ellos la partida';
    }
    return winner === 'us' ? '¡Set para nosotros!' : 'Set para ellos';
  }

  private buildReason(): string {
    switch (this.result.busted) {
      case 'us':
        return 'Nos pasamos de 3';
      case 'them':
        return 'Se pasaron de 3';
      case null:
        return 'Con 3 justos';
    }
  }
}
