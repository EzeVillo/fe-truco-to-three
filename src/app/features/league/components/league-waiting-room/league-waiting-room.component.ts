import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { VISIBILITY } from '../../../../core/models/enums';
import { JoinCodeComponent } from '../../../../shared/components/join-code/join-code.component';
import { InviteFriendsComponent } from '../../../social/components/invite-friends/invite-friends.component';
import type { LeagueState } from '../../models/league.models';

/** Liga que todavía no empezó: quiénes están, cuántos faltan y cómo invitar. */
@Component({
  selector: 'app-league-waiting-room',
  standalone: true,
  imports: [DatePipe, InviteFriendsComponent, JoinCodeComponent],
  templateUrl: './league-waiting-room.component.html',
  styleUrl: './league-waiting-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueWaitingRoomComponent {
  readonly league = input.required<LeagueState>();
  /** Nombre con el que figura el jugador en la liga. */
  readonly viewer = input<string | null>(null);
  /** Los invitados no tienen amigos a quienes invitar. */
  readonly canInviteFriends = input<boolean>(false);
  readonly starting = input<boolean>(false);
  readonly leaving = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly start = output<void>();
  readonly leave = output<void>();

  readonly missing = computed(() => this.league().totalSlots - this.league().occupiedSlots);
  readonly emptySlots = computed(() => Array.from({ length: this.missing() }, (_, i) => i));
  readonly isCreator = computed(() =>
    this.league().participants.some((p) => p.creator && p.player === this.viewer()),
  );
  readonly busy = computed(() => this.starting() || this.leaving());

  readonly headline = computed(() => {
    const missing = this.missing();
    if (missing === 0) {
      return 'Ya están todos';
    }
    return missing === 1 ? 'Falta 1 jugador' : `Faltan ${missing} jugadores`;
  });

  readonly howItStarts = computed(() => {
    if (this.league().visibility === VISIBILITY.PUBLIC) {
      return 'La liga empieza sola cuando se completa.';
    }
    const { host } = this.league();
    if (this.missing() === 0) {
      return this.isCreator() ? 'Podés empezar cuando quieras.' : `Falta que ${host} la empiece.`;
    }
    return this.isCreator()
      ? 'Cuando estén todos, la empezás vos.'
      : `Cuando estén todos, la empieza ${host}.`;
  });
}
