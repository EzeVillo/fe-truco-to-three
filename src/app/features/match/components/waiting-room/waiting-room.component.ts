import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { JoinCodeComponent } from '../../../../shared/components/join-code/join-code.component';
import { InviteFriendPickerComponent } from '../../../social/components/invite-friend-picker/invite-friend-picker.component';
import { SocialStore } from '../../../social/services/social.store';
import { VISIBILITY, type Visibility } from '../../../../core/models/enums';

/**
 * Sala de espera de una partida privada (estados previos a IN_PROGRESS).
 * Presentacional: recibe el estado derivado y emite las acciones (iniciar/salir).
 * Cuando ambos jugadores estan presentes, cada uno confirma que esta listo antes
 * de empezar. Feature 015.
 */
@Component({
  selector: 'app-waiting-room',
  standalone: true,
  imports: [DatePipe, InviteFriendPickerComponent, JoinCodeComponent],
  templateUrl: './waiting-room.component.html',
  styleUrl: './waiting-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaitingRoomComponent {
  /** El visor es el anfitrión (PLAYER_ONE). */
  readonly isHost = input<boolean>(false);
  /** Id de la partida (target de las invitaciones a amigos). */
  readonly matchId = input<string | null>(null);
  /** Codigo recibido al crear la partida (privada o pública). */
  readonly joinCode = input<string | null>(null);
  /** Visibilidad de la partida; determina el título de la sala. */
  readonly visibility = input<Visibility>(VISIBILITY.PRIVATE);

  /** Título de la sala según la visibilidad. */
  readonly title = computed(() => {
    if (this.isLeagueMatch()) {
      return 'Partida de liga';
    }
    return this.visibility() === VISIBILITY.PUBLIC ? 'Partida pública' : 'Partida privada';
  });
  /** Partida de liga: no se invita a nadie ni se puede salir, y hay que confirmar a tiempo. */
  readonly isLeagueMatch = input<boolean>(false);
  /** epochMillis en que vence la sala; null si no se conoce. */
  readonly deadline = input<number | null>(null);
  /** Nombre del anfitrión. */
  readonly hostUsername = input<string>('');
  /** Nombre del rival; null mientras no se haya unido. */
  readonly rivalUsername = input<string | null>(null);
  /** Hay rival presente (habilita Iniciar para el anfitrión). */
  readonly rivalPresent = input<boolean>(false);
  /** El visor puede marcarse listo (hay rival presente y todavia no confirmo). */
  readonly canStart = input<boolean>(false);
  /** El visor ya confirmo que esta listo para jugar. */
  readonly selfReady = input<boolean>(false);
  /** El otro jugador ya confirmo que esta listo para jugar. */
  readonly opponentReady = input<boolean>(false);
  /** El anfitrion ya confirmo que esta listo para jugar. */
  readonly hostReady = input<boolean>(false);
  /** El rival ya confirmo que esta listo para jugar. */
  readonly rivalReady = input<boolean>(false);
  /** Confirmacion de listo en curso. */
  readonly starting = input<boolean>(false);
  /** Acción de salida en curso. */
  readonly leaving = input<boolean>(false);

  readonly start = output<void>();
  readonly leave = output<void>();

  private readonly social = inject(SocialStore);

  /** Muestra/oculta el selector de amigos a invitar. */
  readonly invitePanelOpen = signal<boolean>(false);

  /** Invitaciones a partida enviadas pendientes para esta partida (US3). */
  readonly outgoingInvitations = computed(() => {
    const id = this.matchId();
    return id === null ? [] : this.social.outgoingInvitations().filter((i) => i.targetId === id);
  });

  toggleInvitePanel(): void {
    this.invitePanelOpen.update((open) => !open);
  }

  /** El picker emitió un amigo a invitar (US1). */
  onInvitePicked(friendUsername: string): void {
    const id = this.matchId();
    if (id !== null) {
      this.social.inviteFriend(friendUsername, id);
    }
  }

  /** Cancela una invitación enviada (US3). */
  onCancelInvitation(invitationId: string): void {
    this.social.cancelInvitation(invitationId);
  }

  startButtonLabel(): string {
    if (this.selfReady() && this.opponentReady()) {
      return 'Empezando...';
    }
    if (this.selfReady()) {
      return 'Esperando al rival...';
    }
    if (this.starting()) {
      return 'Marcando listo...';
    }
    return 'Estoy listo';
  }

  statusMessage(): string {
    if (!this.rivalPresent()) {
      return 'Esperando a que se una un rival.';
    }
    if (this.selfReady() && this.opponentReady()) {
      return 'Los dos estan listos. La partida esta por empezar.';
    }
    if (this.selfReady()) {
      return 'Esperando a que el rival confirme.';
    }
    if (this.opponentReady()) {
      return 'El rival ya esta listo.';
    }
    return 'Cuando ambos confirmen, empieza la partida.';
  }

  onStart(): void {
    if (this.canStart() && !this.starting() && !this.selfReady()) {
      this.start.emit();
    }
  }

  onLeave(): void {
    if (!this.leaving()) {
      this.leave.emit();
    }
  }
}
