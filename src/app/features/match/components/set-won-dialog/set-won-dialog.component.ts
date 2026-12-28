import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { TallyComponent } from '../../../../shared/components/tally/tally.component';

export interface SetWonDialogData {
  /** Nombre del jugador local (o PLAYER_ONE en modo espectador). */
  playerName: string;
  /** Nombre del rival (o PLAYER_TWO en modo espectador). */
  opponentName: string;
  /** Sets ganados por el jugador local en la partida. */
  playerSetsWon: number;
  /** Sets ganados por el rival en la partida. */
  opponentSetsWon: number;
  /** Total de sets de la partida (1, 3 o 5). */
  setsToPlay: 1 | 3 | 5;
  /** Número del set que acaba de terminar. */
  setNumber: number;
  /** `true` si la partida ya terminó con este set. */
  matchFinished: boolean;
  /** `true` si el jugador local (o PLAYER_ONE) ganó. */
  localWonMatch: boolean;
  /** Quién perdió el set por pasarse de 3, si terminó así. */
  busted?: 'player' | 'opponent';
  /** Modo espectador: texto y colores neutros, sin "ganaste/perdiste". */
  spectatorMode?: boolean;
}

/** Un puntaje mayor a 3 significa que ese lado se pasó y perdió el set. */
export function bustedSide(
  playerPoints: number,
  opponentPoints: number,
): SetWonDialogData['busted'] {
  if (playerPoints > 3) {
    return 'player';
  }
  return opponentPoints > 3 ? 'opponent' : undefined;
}

@Component({
  selector: 'app-set-won-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, TallyComponent],
  templateUrl: './set-won-dialog.component.html',
  styleUrl: './set-won-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetWonDialogComponent {
  readonly data = inject<SetWonDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<SetWonDialogComponent, void>>(MatDialogRef);

  /** `true` si el jugador local ganó la partida. */
  get isMatchWon(): boolean {
    return this.data.matchFinished && this.data.localWonMatch;
  }

  /** `true` si el jugador local perdió la partida. */
  get isMatchLost(): boolean {
    return this.data.matchFinished && !this.data.localWonMatch;
  }

  /** `true` si ganó el set pero la partida sigue. */
  get isSetOnlyWon(): boolean {
    return !this.data.matchFinished && this.data.localWonMatch;
  }

  /** `true` si perdió el set pero la partida sigue. */
  get isSetOnlyLost(): boolean {
    return !this.data.matchFinished && !this.data.localWonMatch;
  }

  /** Nombre del ganador (playerName si localWonMatch, opponentName si no). */
  get winnerName(): string {
    return this.data.localWonMatch ? this.data.playerName : this.data.opponentName;
  }

  /** Texto principal del modal según el estado. */
  get titleText(): string {
    if (this.data.spectatorMode) {
      return this.data.matchFinished ? `Ganó ${this.winnerName}` : `Set para ${this.winnerName}`;
    }
    if (this.isMatchWon) {
      return '¡Ganaste!';
    }
    if (this.isMatchLost) {
      return '¡Perdiste!';
    }
    if (this.isSetOnlyWon) {
      return '¡Ganaste el set!';
    }
    return 'Perdiste el set';
  }

  /** Explica el fósforo quemado, o `null` si nadie se pasó. */
  get bustedText(): string | null {
    if (!this.data.busted) {
      return null;
    }
    if (this.data.busted === 'player' && !this.data.spectatorMode) {
      return 'Te pasaste de 3';
    }
    const name = this.data.busted === 'player' ? this.data.playerName : this.data.opponentName;
    return `${name} se pasó de 3`;
  }

  /** Texto de contexto según el estado de la partida, o `null` si no corresponde. */
  get contextMessage(): string | null {
    if (this.data.spectatorMode) {
      return null;
    }
    if (this.isMatchWon) {
      return '¡Felicitaciones!';
    }
    if (this.isMatchLost) {
      return '¡La próxima será!';
    }
    return null;
  }

  close(): void {
    this.dialogRef.close();
  }
}
