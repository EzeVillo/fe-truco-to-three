import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { FriendsPageComponent } from './friends-page.component';
import { ChatStore } from '../../../chat/services/chat.store';
import { SocialStore } from '../../services/social.store';
import type { FriendSummary, SocialPreferences } from '../../../../core/models/social.models';

describe('FriendsPageComponent', () => {
  let fixture: ComponentFixture<FriendsPageComponent>;
  let component: FriendsPageComponent;

  const loading = signal(false);
  const error = signal<string | null>(null);
  const actionError = signal<string | null>(null);
  const inviteActionError = signal<string | null>(null);
  const friends = signal<FriendSummary[]>([]);
  const incoming = signal<{ requesterUsername: string }[]>([]);
  const outgoing = signal<{ addresseeUsername: string }[]>([]);
  const preferences = signal<SocialPreferences | null>({ acceptsFriendRequests: true });
  const preferencesError = signal<string | null>(null);

  const storeMock = {
    loading,
    error,
    actionError,
    inviteActionError,
    friends,
    incoming,
    outgoing,
    preferences,
    preferencesError,
    friendsCount: signal(0),
    incomingCount: signal(0),
    start: vi.fn(),
    bootstrap: vi.fn(),
    retry: vi.fn(),
    sendRequest: vi.fn(() => true),
    acceptRequest: vi.fn(),
    declineRequest: vi.fn(),
    cancelRequest: vi.fn(),
    removeFriend: vi.fn(),
    inviteFriend: vi.fn(),
    setAcceptsFriendRequests: vi.fn(),
  };

  const chatMock = {
    panelOpen: signal(false),
    friend: signal<string | null>(null),
    openFriend: vi.fn(),
    leave: vi.fn(),
  };

  const dialogMock = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
  const routerMock = { navigateByUrl: vi.fn(), navigate: vi.fn(() => Promise.resolve(true)) };

  beforeEach(() => {
    loading.set(false);
    error.set(null);
    inviteActionError.set(null);
    friends.set([]);
    incoming.set([]);
    outgoing.set([]);
    preferences.set({ acceptsFriendRequests: true });
    preferencesError.set(null);
    vi.clearAllMocks();
    routerMock.navigate.mockReturnValue(Promise.resolve(true));

    TestBed.configureTestingModule({
      imports: [FriendsPageComponent],
      providers: [
        { provide: SocialStore, useValue: storeMock },
        { provide: ChatStore, useValue: chatMock },
        { provide: Router, useValue: routerMock },
        { provide: MatDialog, useValue: dialogMock },
      ],
    });
    fixture = TestBed.createComponent(FriendsPageComponent);
    component = fixture.componentInstance;
  });

  function friend(over: Partial<FriendSummary> & { friendUsername: string }): FriendSummary {
    return {
      online: false,
      availability: 'AVAILABLE',
      busyReason: null,
      spectatableMatch: null,
      ...over,
    };
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('en ngOnInit arranca el store y bootstrapea', () => {
    fixture.detectChanges();
    expect(storeMock.start).toHaveBeenCalled();
    expect(storeMock.bootstrap).toHaveBeenCalled();
  });

  it('abre el chat con el amigo y lo cierra al salir de la página', () => {
    friends.set([friend({ friendUsername: 'martina' })]);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[aria-label="Chatear"]')!
      .click();
    expect(chatMock.openFriend).toHaveBeenCalledWith('martina');

    fixture.destroy();
    expect(chatMock.leave).toHaveBeenCalled();
  });

  it('al eliminar al amigo con el que se chatea también cierra el chat', () => {
    chatMock.friend.set('martina');
    component.onRemove('martina');
    expect(chatMock.leave).toHaveBeenCalled();
    chatMock.friend.set(null);
  });

  it('muestra estado de carga', () => {
    loading.set(true);
    fixture.detectChanges();
    expect(text()).toContain('Cargando');
  });

  it('muestra error con botón de reintento', () => {
    error.set('No pudimos conectarnos. Reintentá en unos segundos.');
    fixture.detectChanges();
    expect(text()).toContain('No pudimos conectarnos');
    const retry = (fixture.nativeElement as HTMLElement).querySelector(
      '.friends-page__state--error .t3-btn',
    )!;
    (retry as HTMLButtonElement).click();
    expect(storeMock.retry).toHaveBeenCalled();
  });

  it('muestra el estado vacío de amigos por defecto', () => {
    fixture.detectChanges();
    expect(text()).toContain('Todav');
  });

  it('al cambiar a la tab Recibidas muestra su estado vacío', () => {
    fixture.detectChanges();
    component.selectTab('incoming');
    fixture.detectChanges();
    expect(text()).toContain('solicitudes pendientes');
  });

  it('eliminar amigo abre el diálogo de confirmación y, si se confirma, llama removeFriend', () => {
    fixture.detectChanges();
    component.onRemove('martina');
    expect(dialogMock.open).toHaveBeenCalled();
    expect(storeMock.removeFriend).toHaveBeenCalledWith('martina');
  });

  it('aceptar solicitud abre el diálogo y, si se confirma, llama acceptRequest', () => {
    fixture.detectChanges();
    component.onAccept('leo');
    expect(dialogMock.open).toHaveBeenCalled();
    expect(storeMock.acceptRequest).toHaveBeenCalledWith('leo');
  });

  it('rechazar solicitud abre el diálogo y, si se confirma, llama declineRequest', () => {
    fixture.detectChanges();
    component.onDecline('leo');
    expect(dialogMock.open).toHaveBeenCalled();
    expect(storeMock.declineRequest).toHaveBeenCalledWith('leo');
  });

  it('cancelar solicitud enviada abre el diálogo y, si se confirma, llama cancelRequest', () => {
    fixture.detectChanges();
    component.onCancel('martina');
    expect(dialogMock.open).toHaveBeenCalled();
    expect(storeMock.cancelRequest).toHaveBeenCalledWith('martina');
  });

  it('onInviteToMatch(): navega a crear partida con el amigo preseleccionado', () => {
    fixture.detectChanges();
    component.onInviteToMatch('martina');
    expect(storeMock.inviteFriend).not.toHaveBeenCalled();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/lobby/online'], {
      queryParams: { inviteFriend: 'martina' },
    });
  });

  it('onInviteToMatch(): evita doble navegación mientras hay una en curso', () => {
    routerMock.navigate.mockReturnValue(new Promise<boolean>(() => undefined));
    fixture.detectChanges();

    component.onInviteToMatch('martina');
    component.onInviteToMatch('ana');

    expect(routerMock.navigate).toHaveBeenCalledOnce();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/lobby/online'], {
      queryParams: { inviteFriend: 'martina' },
    });
  });

  it('muestra el error de invitación del store', () => {
    friends.set([friend({ friendUsername: 'ana' })]);
    inviteActionError.set('No se pudo invitar.');
    fixture.detectChanges();
    expect(text()).toContain('No se pudo invitar.');
  });
});
