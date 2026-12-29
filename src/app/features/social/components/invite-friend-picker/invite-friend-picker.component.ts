import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  type OnInit,
} from '@angular/core';
import { SocialStore } from '../../services/social.store';
import { busyReasonCopy } from '../../../../shared/error-copy/error-copy';
import type { FriendSummary } from '../../../../core/models/social.models';

/**
 * Selector reutilizable de amigo a invitar a una partida, liga o copa (feature 025, US1/US1b).
 *
 * Muestra TODOS los amigos del store; sólo habilita la acción de invitar de
 * los `AVAILABLE` que además estén `online`. Si están offline se muestra
 * "Desconectado"; si están `online` pero `BUSY` se muestra el motivo.
 * Emite `invite(friendUsername)`; el contenedor decide el `targetId`.
 *
 * En una partida hay un solo lugar: una vez que se envía (o está en vuelo) una
 * invitación para `targetId`, todos los demás botones quedan deshabilitados hasta
 * que se resuelva o se cancele. Con `multiple` (ligas y copas) sólo se bloquea al ya invitado.
 */
@Component({
  selector: 'app-invite-friend-picker',
  standalone: true,
  templateUrl: './invite-friend-picker.component.html',
  styleUrl: './invite-friend-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteFriendPickerComponent implements OnInit {
  readonly store = inject(SocialStore);

  /** Emite el username del amigo a invitar. */
  readonly invite = output<string>();

  /** Id de la partida, liga o copa a la que se invita; usado para no repetir invitaciones. */
  readonly targetId = input<string | null>(null);
  /** Se puede invitar a varios amigos a la vez. */
  readonly multiple = input<boolean>(false);

  /** Username del amigo al que se está invitando en este momento (feedback inmediato). */
  readonly invitingUsername = signal<string | null>(null);
  private inviteTimeoutId: number | null = null;

  /** Amigos (en minúsculas) con una invitación pendiente a esta partida o liga. */
  private readonly invited = computed(() => {
    const id = this.targetId();
    return new Set(
      this.store
        .outgoingInvitations()
        .filter((i) => i.targetId === id)
        .map((i) => i.recipientUsername.toLowerCase()),
    );
  });

  constructor() {
    // Si hay un error de invitación, limpiar el estado local de in-flight.
    effect(() => {
      if (this.store.inviteActionError() !== null) {
        this.clearInviting();
      }
    });

    // Si la invitación ya aparece en el store, limpiar el estado local.
    effect(() => {
      const username = this.invitingUsername();
      if (username !== null && this.invited().has(username.toLowerCase())) {
        this.clearInviting();
      }
    });
  }

  ngOnInit(): void {
    // Garantiza la suscripción social y la carga de amigos con disponibilidad
    // cuando el picker se abre fuera de la página de amigos (p. ej. sala de espera).
    this.store.start();
    this.store.bootstrap();
    this.store.clearInviteActionError();
  }

  canInvite(friend: FriendSummary): boolean {
    return this.invitingUsername() === null && this.isInvitable(friend);
  }

  /** Va a poder invitarse apenas termine de enviarse la invitación en vuelo. */
  isNext(friend: FriendSummary): boolean {
    return this.multiple() && !this.isInviting(friend) && this.isInvitable(friend);
  }

  private isInvitable(friend: FriendSummary): boolean {
    return friend.online && friend.availability === 'AVAILABLE' && !this.isBlocked(friend);
  }

  /** Ya invitado o, si hay un solo lugar, ya se invitó a alguien. */
  private isBlocked(friend: FriendSummary): boolean {
    return this.multiple()
      ? this.invited().has(friend.friendUsername.toLowerCase())
      : this.invited().size > 0;
  }

  private isInviting(friend: FriendSummary): boolean {
    return this.invitingUsername()?.toLowerCase() === friend.friendUsername.toLowerCase();
  }

  reasonLabel(friend: FriendSummary): string {
    if (this.isInviting(friend)) {
      return 'Invitando…';
    }
    if (this.isBlocked(friend) || (!this.multiple() && this.invitingUsername() !== null)) {
      return 'Invitación enviada';
    }
    if (!friend.online) {
      return '';
    }
    return busyReasonCopy(friend.busyReason);
  }

  onInvite(friend: FriendSummary): void {
    if (this.canInvite(friend)) {
      this.invitingUsername.set(friend.friendUsername);
      this.invite.emit(friend.friendUsername);
      this.inviteTimeoutId = window.setTimeout(() => {
        this.invitingUsername.set(null);
      }, 8000);
    }
  }

  private clearInviting(): void {
    this.invitingUsername.set(null);
    if (this.inviteTimeoutId !== null) {
      clearTimeout(this.inviteTimeoutId);
      this.inviteTimeoutId = null;
    }
  }
}
