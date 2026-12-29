import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BOUT_STATUS } from '../../../../core/models/enums';
import type { CupBout, CupState } from '../../models/cup.models';
import { boutHas, sortedRounds } from '../../utils/cup-view';

interface Side {
  name: string | null;
  isViewer: boolean;
  won: boolean;
  lost: boolean;
}

/** Los cruces de la copa: una ronda debajo de otra en el celular y como cuadro en escritorio. */
@Component({
  selector: 'app-cup-bracket',
  standalone: true,
  imports: [],
  templateUrl: './cup-bracket.component.html',
  styleUrl: './cup-bracket.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CupBracketComponent {
  readonly cup = input.required<CupState>();
  readonly viewer = input<string | null>(null);
  /** Quien tiene su propia partida esperando no puede ponerse a mirar otra. */
  readonly canSpectate = input(false);

  readonly spectate = output<string>();

  readonly rounds = computed(() => {
    const rounds = sortedRounds(this.cup());
    return rounds.map((round, index) => ({
      roundNumber: round.roundNumber,
      title: round.roundName === 'Semifinal' ? 'Semifinales' : round.roundName,
      bouts: round.bouts.map((bout) => {
        const isFinal = index === rounds.length - 1;
        return {
          boutId: bout.boutId,
          isMine: boutHas(bout, this.viewer()),
          isLive: bout.status === BOUT_STATUS.PENDING,
          sides: this.sidesOf(bout),
          status: this.statusOf(bout, isFinal),
          spectatableMatchId: this.spectatableMatchId(bout),
          spectateLabel: `Mirar a ${bout.playerOne} contra ${bout.playerTwo}`,
        };
      }),
    }));
  });

  private sidesOf(bout: CupBout): Side[] {
    // El que pasa directo no tiene rival: mostrar un lugar vacío daría a entender que falta alguien.
    const names =
      bout.status === BOUT_STATUS.BYE ? [bout.playerOne] : [bout.playerOne, bout.playerTwo];
    return names.map((name) => ({
      name,
      isViewer: name !== null && name === this.viewer(),
      won: name !== null && name === bout.winner,
      lost: name !== null && bout.winner !== null && name !== bout.winner,
    }));
  }

  private statusOf(bout: CupBout, isFinal: boolean): string {
    switch (bout.status) {
      case BOUT_STATUS.BYE:
        return 'Pasa directo';
      case BOUT_STATUS.PENDING:
        return 'En juego';
      case BOUT_STATUS.AWAITING:
        return 'Por jugar';
      case BOUT_STATUS.FINISHED: {
        const verb = isFinal ? 'Ganó' : 'Pasó';
        if (bout.winner === this.viewer()) {
          return isFinal ? 'Ganaste' : 'Pasaste';
        }
        return `${verb} ${bout.winner}`;
      }
    }
  }

  /** Partida ajena en juego que se puede mirar, o null. */
  private spectatableMatchId(bout: CupBout): string | null {
    const live = bout.status === BOUT_STATUS.PENDING && !boutHas(bout, this.viewer());
    return live && this.canSpectate() ? bout.matchId : null;
  }
}
