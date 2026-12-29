import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { VISIBILITY } from '../../../../core/models/enums';
import { JoinCodeComponent } from '../../../../shared/components/join-code/join-code.component';
import { InviteFriendsComponent } from '../../../social/components/invite-friends/invite-friends.component';
import type { CupState } from '../../models/cup.models';
import { byeCount } from '../../utils/cup-view';

/** Copa que todavía no empezó: quiénes están, cuántos faltan y cómo invitar. */
@Component({
  selector: 'app-cup-waiting-room',
  standalone: true,
  imports: [DatePipe, InviteFriendsComponent, JoinCodeComponent],
  templateUrl: './cup-waiting-room.component.html',
  styleUrl: './cup-waiting-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CupWaitingRoomComponent {
  readonly cup = input.required<CupState>();
  /** Nombre con el que figura el jugador en la copa. */
  readonly viewer = input<string | null>(null);
  /** Los invitados no tienen amigos a quienes invitar. */
  readonly canInviteFriends = input<boolean>(false);
  readonly starting = input<boolean>(false);
  readonly leaving = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly start = output<void>();
  readonly leave = output<void>();

  readonly missing = computed(() => this.cup().totalSlots - this.cup().occupiedSlots);
  readonly emptySlots = computed(() => Array.from({ length: this.missing() }, (_, i) => i));
  readonly isCreator = computed(() =>
    this.cup().participants.some((p) => p.creator && p.player === this.viewer()),
  );
  readonly busy = computed(() => this.starting() || this.leaving());

  readonly headline = computed(() => {
    const missing = this.missing();
    if (missing === 0) {
      return 'Ya están todos';
    }
    return missing === 1 ? 'Falta 1 jugador' : `Faltan ${missing} jugadores`;
  });

  /** Con 5, 6 o 7 jugadores no alcanza para armar todos los cruces: algunos pasan de ronda. */
  private readonly byes = computed(() => byeCount(this.cup().totalSlots));
  readonly hasByes = computed(() => this.byes() > 0);
  readonly byesLabel = computed(() =>
    this.byes() === 1
      ? 'uno pasa directo a la semifinal'
      : `${this.byes()} pasan directo a la semifinal`,
  );

  readonly howItStarts = computed(() => {
    if (this.cup().visibility === VISIBILITY.PUBLIC) {
      return 'La copa empieza sola cuando se completa.';
    }
    const { host } = this.cup();
    if (this.missing() === 0) {
      return this.isCreator() ? 'Podés empezar cuando quieras.' : `Falta que ${host} la empiece.`;
    }
    return this.isCreator()
      ? 'Cuando estén todos, la empezás vos.'
      : `Cuando estén todos, la empieza ${host}.`;
  });
}
