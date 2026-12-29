import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { AuthStore } from '../../../../core/auth/auth.store';
import {
  DEFAULT_MATCH_FORMAT,
  MATCH_FORMAT_LABELS,
  type MatchFormat,
} from '../../../../core/models/match.models';
import { AudioPlaybackService } from '../../../../core/services/audio-playback.service';
import { BackButtonComponent } from '../../../../shared/components/back-button';
import {
  ConfirmDialogComponent,
  type ConfirmDialogData,
} from '../../../../shared/components/confirm-dialog';
import { TallyComponent } from '../../../../shared/components/tally/tally.component';
import { TapActionDirective } from '../../../../shared/directives/tap-action.directive';
import { MatchFormatSelectorComponent } from '../../../lobby/components/match-format-selector/match-format-selector.component';
import { MATCH_OUTCOME_AUDIO_PATHS } from '../../../match/services/match-call-audio.service';
import {
  SetResultDialogComponent,
  type SetResultAction,
} from '../../components/set-result-dialog/set-result-dialog.component';
import { canAddPoint, type SetResult, type Side } from '../../models/scorer.models';
import { ScorerStore } from '../../services/scorer.store';

/** Espera con 3 justos antes de cerrar el set: es el lapso para anotar que se pasó. */
export const WIN_DELAY_MS = 3000;
/** Con el set ya quemado no queda nada por anotar: sólo se deja ver el fósforo. */
export const BUST_DELAY_MS = 1500;

/**
 * Anotador para jugar con cartas de verdad. Es público y no usa el backend: el shell
 * (`App`) lo muestra aunque el servidor esté dormido o no haya conexión.
 */
@Component({
  selector: 'app-scorer-page',
  standalone: true,
  imports: [BackButtonComponent, MatchFormatSelectorComponent, TallyComponent, TapActionDirective],
  templateUrl: './scorer-page.component.html',
  styleUrl: './scorer-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScorerPageComponent {
  private readonly store = inject(ScorerStore);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly audio = inject(AudioPlaybackService);

  private resultDialog: MatDialogRef<SetResultDialogComponent, SetResultAction> | null = null;

  readonly started = this.store.started;
  readonly canUndo = this.store.canUndo;
  readonly selectedFormat = signal<MatchFormat>(this.store.format() ?? DEFAULT_MATCH_FORMAT);
  readonly formatLabel = computed(() => MATCH_FORMAT_LABELS[this.store.format() ?? 'BEST_OF_3']);

  readonly sides = computed(() => {
    const score = this.store.score();
    const result = this.store.setResult();
    return (
      [
        { id: 'us', name: 'Nosotros', bustQuestion: '¿Nos pasamos? Tocá otra vez' },
        { id: 'them', name: 'Ellos', bustQuestion: '¿Se pasaron? Tocá otra vez' },
      ] as const
    ).map((side) => {
      const { points, sets } = score[side.id];
      const busted = result?.busted === side.id;
      return {
        ...side,
        points,
        sets,
        busted,
        /** Tiene 3 justos y todavía está a tiempo de pasarse. */
        closing: result?.winner === side.id && result.busted === null,
        canAdd: canAddPoint(score, side.id),
      };
    });
  });

  readonly announcement = computed(() =>
    this.sides()
      .map((side) => `${side.name}: ${side.busted ? 'quemado' : side.points}`)
      .join('. '),
  );

  readonly winDelay = `${WIN_DELAY_MS}ms`;

  constructor() {
    inject(Title).setTitle('Anotador de Truco a 3');
    this.audio.preload(
      [MATCH_OUTCOME_AUDIO_PATHS.SET, MATCH_OUTCOME_AUDIO_PATHS.MATCH].flatMap((paths) => [
        paths.win,
        paths.lose,
      ]),
    );

    // Cada punto (o deshacer) cambia el resultado y reinicia la espera.
    effect((onCleanup) => {
      const result = this.store.setResult();
      if (!result) {
        return;
      }
      const timer = setTimeout(
        () => untracked(() => this.openResult(result)),
        result.busted ? BUST_DELAY_MS : WIN_DELAY_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });

    inject(DestroyRef).onDestroy(() => this.resultDialog?.close());
  }

  start(): void {
    this.store.start(this.selectedFormat());
  }

  addPoint(side: Side): void {
    this.store.addPoint(side);
  }

  undo(): void {
    this.store.undo();
  }

  /** Vuelve a elegir los sets; pregunta antes si hay puntos anotados. */
  newMatch(): void {
    if (!this.canUndo()) {
      this.store.reset();
      return;
    }

    const data: ConfirmDialogData = {
      title: '¿Empezar una partida nueva?',
      message: 'Se borra lo que anotaste en esta.',
      confirmLabel: 'Empezar de nuevo',
      cancelLabel: 'Seguir con esta',
      variant: 'destructive',
    };
    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data,
        panelClass: 't3-confirm-dialog',
        backdropClass: 't3-confirm-backdrop',
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.store.reset();
        }
      });
  }

  goBack(): void {
    void this.router.navigateByUrl(this.auth.isAuthenticated() ? '/lobby' : '/');
  }

  private openResult(result: SetResult): void {
    // La confirmación de "partida nueva" pudo quedar abierta durante la espera.
    this.dialog.closeAll();

    const outcome = MATCH_OUTCOME_AUDIO_PATHS[result.matchFinished ? 'MATCH' : 'SET'];
    this.audio.play(result.winner === 'us' ? outcome.win : outcome.lose);

    this.resultDialog = this.dialog.open<SetResultDialogComponent, SetResult, SetResultAction>(
      SetResultDialogComponent,
      {
        data: result,
        panelClass: 't3-set-won-dialog',
        backdropClass: 't3-set-won-backdrop',
        disableClose: true,
      },
    );
    this.resultDialog.afterClosed().subscribe((action) => {
      this.resultDialog = null;
      this.applyAction(action);
    });
  }

  private applyAction(action: SetResultAction | undefined): void {
    switch (action) {
      case 'next-set':
        this.store.nextSet();
        break;
      case 'rematch':
        this.store.start(this.store.format() ?? DEFAULT_MATCH_FORMAT);
        break;
      case 'new-match':
        this.store.reset();
        break;
      case 'undo':
        this.store.undo();
        break;
      case undefined:
        // Se cerró al salir de la página: al volver se muestra de nuevo.
        break;
    }
  }
}
