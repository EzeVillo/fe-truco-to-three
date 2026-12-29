import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  FriendSummary,
  OutgoingResourceInvitation,
  ResourceInvitationTargetType,
} from '../../../../core/models/social.models';
import { SocialStore } from '../../services/social.store';
import { InviteFriendsComponent } from './invite-friends.component';

function invitationTo(recipientUsername: string, targetId: string): OutgoingResourceInvitation {
  return {
    invitationId: `inv-${recipientUsername}`,
    recipientUsername,
    targetType: 'LEAGUE',
    targetId,
    status: 'PENDING',
    expiresAt: 1000,
  };
}

describe('InviteFriendsComponent', () => {
  const outgoingInvitations = signal<OutgoingResourceInvitation[]>([]);
  const ana: FriendSummary = {
    friendUsername: 'ana',
    online: true,
    availability: 'AVAILABLE',
    busyReason: null,
    spectatableMatch: null,
  };
  const social = {
    friends: signal([ana]),
    inviteActionError: signal<string | null>(null),
    outgoingInvitations,
    start: vi.fn(),
    bootstrap: vi.fn(),
    clearInviteActionError: vi.fn(),
    inviteFriend: vi.fn(),
    cancelInvitation: vi.fn(),
  };

  function render(targetType: ResourceInvitationTargetType, targetId: string) {
    TestBed.configureTestingModule({
      imports: [InviteFriendsComponent],
      providers: [{ provide: SocialStore, useValue: social }],
    });
    const fixture = TestBed.createComponent(InviteFriendsComponent);
    fixture.componentRef.setInput('targetType', targetType);
    fixture.componentRef.setInput('targetId', targetId);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      click: (selector: string) => {
        el.querySelector<HTMLButtonElement>(selector)!.click();
        fixture.detectChanges();
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    outgoingInvitations.set([]);
  });

  it.each([
    ['MATCH', 'match-1'],
    ['LEAGUE', 'liga-1'],
    ['CUP', 'copa-1'],
  ] as const)('abre el selector e invita con el tipo %s', (targetType, targetId) => {
    const { el, click } = render(targetType, targetId);
    expect(el.querySelector('app-invite-friend-picker')).toBeNull();

    click('.invite-friends__toggle');
    click('.invite-picker__action');

    expect(social.inviteFriend).toHaveBeenCalledWith('ana', targetId, targetType);
  });

  it('lista sólo las invitaciones de esta liga y permite cancelarlas', () => {
    outgoingInvitations.set([invitationTo('martina', 'liga-1'), invitationTo('otra', 'liga-2')]);
    const { el, click } = render('LEAGUE', 'liga-1');

    const sent = el.querySelectorAll('.invite-friends__item');
    expect(sent).toHaveLength(1);
    expect(sent[0].textContent).toContain('martina');

    click('.invite-friends__item button');
    expect(social.cancelInvitation).toHaveBeenCalledWith('inv-martina');
  });
});
