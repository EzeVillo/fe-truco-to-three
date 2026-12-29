import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { WaitingRoomComponent } from './waiting-room.component';
import { InviteFriendsComponent } from '../../../social/components/invite-friends/invite-friends.component';
import { SocialStore } from '../../../social/services/social.store';
import type { OutgoingResourceInvitation } from '../../../../core/models/social.models';

// Fake del SocialStore que usa el bloque de invitaciones embebido.
const friends = signal<unknown[]>([]);
const inviteActionError = signal<string | null>(null);
const outgoingInvitations = signal<OutgoingResourceInvitation[]>([]);
const socialMock = {
  friends,
  inviteActionError,
  outgoingInvitations,
  start: vi.fn(),
  bootstrap: vi.fn(),
  clearInviteActionError: vi.fn(),
  inviteFriend: vi.fn(),
  cancelInvitation: vi.fn(),
};

function setup() {
  TestBed.configureTestingModule({
    imports: [WaitingRoomComponent],
    providers: [provideAnimationsAsync(), { provide: SocialStore, useValue: socialMock }],
  });
}

describe('WaitingRoomComponent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    friends.set([]);
    inviteActionError.set(null);
    outgoingInvitations.set([]);
  });

  it('anfitrion sin rival en flujo normal: muestra codigo y deja Iniciar deshabilitado', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('joinCode', 'ABC123');
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalPresent', false);
    fixture.componentRef.setInput('canStart', false);
    fixture.detectChanges();

    const code = fixture.debugElement.query(By.css('.join-code__code'));
    expect((code.nativeElement as HTMLElement).textContent?.trim()).toBe('ABC123');

    const empty = fixture.debugElement.query(By.css('.waiting-room__player-name--empty'));
    expect(empty).toBeTruthy();

    const startBtn = fixture.debugElement.query(By.css('.waiting-room__start'));
    expect((startBtn.nativeElement as HTMLButtonElement).disabled).toBe(true);
  });

  it('titula segun la visibilidad de la partida', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.detectChanges();
    // Por defecto (PRIVATE).
    expect(
      fixture.debugElement.query(By.css('.waiting-room__title')).nativeElement.textContent,
    ).toContain('Partida privada');

    fixture.componentRef.setInput('visibility', 'PUBLIC');
    fixture.detectChanges();
    expect(
      fixture.debugElement.query(By.css('.waiting-room__title')).nativeElement.textContent,
    ).toContain('Partida pública');
  });

  it('anfitrion: muestra codigo aunque el flujo haya pedido ocultar controles', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('joinCode', 'ABC123');
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalPresent', false);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('.join-code'))).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('ABC123');
  });

  it('anfitrion con rival presente: "Estoy listo" habilitado y emite start', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('rivalUsername', 'martina');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.componentRef.setInput('canStart', true);
    fixture.detectChanges();

    const startBtn = fixture.debugElement.query(By.css('.waiting-room__start'));
    expect((startBtn.nativeElement as HTMLButtonElement).disabled).toBe(false);
    expect((startBtn.nativeElement as HTMLButtonElement).textContent?.trim()).toBe('Estoy listo');

    const spy = vi.fn();
    fixture.componentInstance.start.subscribe(spy);
    (startBtn.nativeElement as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledOnce();
  });

  it('invitado con rival presente: no muestra codigo y puede marcarse listo', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', false);
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalUsername', 'martina');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.componentRef.setInput('canStart', true);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('.join-code'))).toBeNull();
    const startBtn = fixture.debugElement.query(By.css('.waiting-room__start'));
    expect(startBtn).toBeTruthy();
    expect((startBtn.nativeElement as HTMLButtonElement).disabled).toBe(false);
    expect((startBtn.nativeElement as HTMLButtonElement).textContent?.trim()).toBe('Estoy listo');
    expect(fixture.nativeElement.textContent).toContain('Cuando ambos confirmen');
  });

  it('muestra que el rival ya esta listo cuando llega su confirmacion', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalUsername', 'martina');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.componentRef.setInput('canStart', true);
    fixture.componentRef.setInput('opponentReady', true);
    fixture.componentRef.setInput('rivalReady', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('El rival ya esta listo.');
    expect(fixture.nativeElement.textContent).toContain('Listo');
  });

  it('cuando el visor ya esta listo deshabilita el boton y espera al rival', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', false);
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalUsername', 'martina');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.componentRef.setInput('canStart', true);
    fixture.componentRef.setInput('selfReady', true);
    fixture.detectChanges();

    const startBtn = fixture.debugElement.query(By.css('.waiting-room__start'));
    expect((startBtn.nativeElement as HTMLButtonElement).disabled).toBe(true);
    expect((startBtn.nativeElement as HTMLButtonElement).textContent?.trim()).toBe(
      'Esperando al rival...',
    );
    expect(fixture.nativeElement.textContent).toContain('Esperando a que el rival confirme.');
  });

  it('emite leave al pulsar Salir', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.leave.subscribe(spy);
    const leaveBtn = fixture.debugElement.query(By.css('.waiting-room__leave'));
    (leaveBtn.nativeElement as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledOnce();
  });

  // ─── Partida de liga o copa ───────────────────────────────────────────────────────

  function tournamentRoom(tournament: 'LEAGUE' | 'CUP', selfReady = false) {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('tournament', tournament);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('joinCode', 'ABC123');
    fixture.componentRef.setInput('hostUsername', 'juancho');
    fixture.componentRef.setInput('rivalUsername', 'martina');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.componentRef.setInput('canStart', true);
    fixture.componentRef.setInput('selfReady', selfReady);
    fixture.componentRef.setInput('deadline', new Date(2026, 0, 1, 21, 40).getTime());
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it.each([
    ['LEAGUE', 'Partida de liga'],
    ['CUP', 'Partida de copa'],
  ] as const)(
    'en una partida de torneo (%s) no ofrece código, invitaciones ni salida',
    (type, title) => {
      const el = tournamentRoom(type);

      expect(el.querySelector('.waiting-room__title')?.textContent).toContain(title);
      expect(el.querySelector('app-join-code')).toBeNull();
      expect(el.querySelector('app-invite-friends')).toBeNull();
      expect(el.querySelector('.waiting-room__leave')).toBeNull();
      expect(el.querySelector('.waiting-room__start')).toBeTruthy();
    },
  );

  it.each([
    ['LEAGUE', 'todas las que te queden'],
    ['CUP', 'quedás afuera de la copa'],
  ] as const)(
    'en una partida de torneo (%s) avisa hasta cuándo confirmar y qué se pierde',
    (type, loss) => {
      const notice =
        tournamentRoom(type).querySelector('.waiting-room__tournament-notice')?.textContent ?? '';

      expect(notice).toContain('21:40');
      expect(notice).toContain(loss);
    },
  );

  it('una vez confirmado, saca el aviso', () => {
    expect(
      tournamentRoom('LEAGUE', true).querySelector('.waiting-room__tournament-notice'),
    ).toBeNull();
  });

  // ─── Invitar amigos (feature 025, US1/US3) ─────────────────────────────────

  it('anfitrión sin rival: ofrece invitar amigos a esta partida', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('matchId', 'match-1');
    fixture.componentRef.setInput('rivalPresent', false);
    fixture.detectChanges();

    const invite = fixture.debugElement.query(By.directive(InviteFriendsComponent));
    expect((invite.componentInstance as InviteFriendsComponent).targetId()).toBe('match-1');
    expect((invite.componentInstance as InviteFriendsComponent).targetType()).toBe('MATCH');
  });

  it('no muestra invitar si hay rival presente', () => {
    setup();
    const fixture = TestBed.createComponent(WaitingRoomComponent);
    fixture.componentRef.setInput('isHost', true);
    fixture.componentRef.setInput('matchId', 'match-1');
    fixture.componentRef.setInput('rivalPresent', true);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(InviteFriendsComponent))).toBeNull();
  });
});
