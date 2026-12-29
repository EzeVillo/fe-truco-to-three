import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { MatchView, SeatView } from '../../utils/derive-match-view';
import { TallyComponent } from '../../../../shared/components/tally/tally.component';
import { ScoreFlashDirective } from '../../directives/score-flash.directive';

@Component({
  selector: 'app-match-status-panel',
  standalone: true,
  imports: [ScoreFlashDirective, TallyComponent],
  templateUrl: './match-status-panel.component.html',
  styleUrl: './match-status-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchStatusPanelComponent {
  readonly view = input.required<MatchView>();
  readonly selfCallText = input<string | null>(null);
  readonly opponentCallText = input<string | null>(null);
  /** Fracción restante del plazo [0, 1] (1 = lleno, 0 = agotado). Feature 013. */
  readonly timerRemainingFraction = input<number>(1);
  /** El plazo está en zona de urgencia (≤ 5 s). */
  readonly timerIsUrgent = input<boolean>(false);
  /** Quien mira no es ninguno de los dos: sin las etiquetas «Vos» y «Rival». */
  readonly spectator = input<boolean>(false);

  /** El reloj de turno corre sobre el asiento propio. */
  readonly selfTimerActive = computed(() => this.view().self.hasActiveDeadline);

  /** El reloj de turno corre sobre el asiento del rival. */
  readonly opponentTimerActive = computed(() => this.view().opponent.hasActiveDeadline);

  /** Sets ganados de la partida, en texto: los fósforos cuentan sólo los puntos de este set. */
  readonly setsText = computed(() => {
    const v = this.view();
    return v.setsToPlay === 1
      ? 'Un solo set'
      : `Sets ganados ${v.self.setsWon} a ${v.opponent.setsWon} · ${v.matchFormatLabel}`;
  });

  scoreLabel(seat: SeatView): string {
    return seat.score > 3
      ? `${seat.username}: ${seat.score} puntos, se pasó de 3`
      : `${seat.username}: ${seat.score} de 3 puntos`;
  }
}
