import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { ResourceInvitationTargetType } from '../../../../core/models/social.models';
import { SocialStore } from '../../services/social.store';
import { InviteFriendPickerComponent } from '../invite-friend-picker/invite-friend-picker.component';

/** Invitar amigos a una partida, liga o copa en espera, con las invitaciones ya enviadas. */
@Component({
  selector: 'app-invite-friends',
  standalone: true,
  imports: [InviteFriendPickerComponent],
  templateUrl: './invite-friends.component.html',
  styleUrl: './invite-friends.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteFriendsComponent {
  private readonly social = inject(SocialStore);

  readonly targetId = input<string | null>(null);
  readonly targetType = input<ResourceInvitationTargetType>('MATCH');

  readonly pickerOpen = signal(false);
  /** Una partida tiene un solo lugar libre; una liga o copa, varios. */
  readonly multiple = computed(() => this.targetType() !== 'MATCH');
  readonly buttonLabel = computed(() => {
    if (this.pickerOpen()) {
      return 'Ocultar amigos';
    }
    return this.multiple() ? 'Invitar amigos' : 'Invitar amigo';
  });
  readonly sent = computed(() => {
    const id = this.targetId();
    return id === null ? [] : this.social.outgoingInvitations().filter((i) => i.targetId === id);
  });

  togglePicker(): void {
    this.pickerOpen.update((open) => !open);
  }

  onInvite(friendUsername: string): void {
    const id = this.targetId();
    if (id !== null) {
      this.social.inviteFriend(friendUsername, id, this.targetType());
    }
  }

  onCancel(invitationId: string): void {
    this.social.cancelInvitation(invitationId);
  }
}
