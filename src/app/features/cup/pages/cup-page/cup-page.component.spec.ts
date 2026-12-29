import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../core/auth/auth.store';
import { ChatStore } from '../../../chat/services/chat.store';
import { InviteFriendsComponent } from '../../../social/components/invite-friends/invite-friends.component';
import { SocialStore } from '../../../social/services/social.store';
import type { CupState } from '../../models/cup.models';
import { CupStateService } from '../../services/cup-state.service';
import { CupsApiService } from '../../services/cups-api.service';
import { boutOf, cupOf, cupWithByes, playingCup } from '../../testing/cup.fixtures';
import { CupPageComponent } from './cup-page.component';

describe('CupPageComponent', () => {
  const api = { startCup: vi.fn(), leaveCup: vi.fn() };
  const dialog = { open: vi.fn() };
  const chat = { panelOpen: signal(false), enterCup: vi.fn(), leave: vi.fn() };
  const state = {
    state: signal<CupState | null>(null),
    loading: signal(false),
    error: signal<unknown>(null),
    cancelled: signal(false),
    start: vi.fn(),
    load: vi.fn(),
    refresh: vi.fn(),
  };

  function setup(cup: CupState | null, username: string | null = 'ana') {
    state.state.set(cup);
    TestBed.configureTestingModule({
      imports: [CupPageComponent],
      providers: [
        provideRouter([]),
        { provide: CupsApiService, useValue: api },
        { provide: MatDialog, useValue: dialog },
        { provide: ChatStore, useValue: chat },
        { provide: SocialStore, useValue: { outgoingInvitations: signal([]) } },
        {
          provide: AuthStore,
          useValue: {
            username: signal(username),
            playerId: signal('12345678-abcd'),
            isGuest: signal(username === null),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ cupId: 'c1' })) },
        },
      ],
    });
    TestBed.overrideComponent(CupPageComponent, {
      set: { providers: [{ provide: CupStateService, useValue: state }] },
    });
    const fixture = TestBed.createComponent(CupPageComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    return {
      fixture,
      el,
      navigate: vi.spyOn(router, 'navigate').mockResolvedValue(true),
      navigateByUrl: vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true),
      headline: () => el.querySelector('h2')?.textContent?.trim(),
      click: (text: string) => {
        const button = [...el.querySelectorAll('button')].find((b) =>
          b.textContent?.includes(text),
        );
        expect(button, `botón «${text}»`).toBeTruthy();
        button!.click();
        fixture.detectChanges();
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    state.loading.set(false);
    state.error.set(null);
    state.cancelled.set(false);
  });

  it('mientras faltan jugadores se puede invitar amigos a la copa, salvo siendo invitado', () => {
    const { fixture } = setup(cupOf(), 'beto');
    const invite = fixture.debugElement.query(By.directive(InviteFriendsComponent))
      .componentInstance as InviteFriendsComponent;
    expect([invite.targetType(), invite.targetId()]).toEqual(['CUP', 'c1']);

    TestBed.resetTestingModule();
    expect(setup(cupOf(), null).el.querySelector('app-invite-friends')).toBeNull();

    TestBed.resetTestingModule();
    const full = cupOf({ status: 'WAITING_FOR_START', occupiedSlots: 4 });
    expect(setup(full).el.querySelector('app-invite-friends')).toBeNull();
  });

  it('abre el chat de la copa sólo mientras se juega', () => {
    const { fixture } = setup(cupOf());
    expect(chat.enterCup).not.toHaveBeenCalled();

    state.state.set(playingCup());
    fixture.detectChanges();
    expect(chat.enterCup).toHaveBeenCalledExactlyOnceWith('c1');

    chat.leave.mockClear();
    state.state.set(playingCup({ status: 'FINISHED' }));
    fixture.detectChanges();
    expect(chat.leave).toHaveBeenCalledOnce();
  });

  it('en espera muestra cuántos faltan, el código y los lugares libres', () => {
    const { el, headline } = setup(cupOf(), 'beto');
    expect(state.start).toHaveBeenCalledWith('c1');
    expect(headline()).toBe('Falta 1 jugador');
    expect(el.textContent).toContain('COPA1234');
    expect(el.textContent).toContain('Lugar libre');
    expect(el.textContent).toContain('la empieza ana');
    expect(el.textContent).not.toContain('Empezar la copa');
  });

  it('completa, quien la creó la empieza', () => {
    api.startCup.mockReturnValue(of(undefined));
    const page = setup(playingCup({ status: 'WAITING_FOR_START', canStart: true }));
    expect(page.headline()).toBe('Ya están todos');
    expect(page.el.textContent).toContain('Podés empezar cuando quieras.');
    page.click('Empezar la copa');
    expect(api.startCup).toHaveBeenCalledWith('c1');
    expect(state.refresh).toHaveBeenCalled();
  });

  it('si no se pudo empezar, lo explica con copy propio', () => {
    api.startCup.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { message: 'crudo' } })),
    );
    const page = setup(playingCup({ status: 'WAITING_FOR_START', canStart: true }));
    page.click('Empezar la copa');
    expect(page.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Todavía no se puede empezar',
    );
    expect(page.el.textContent).not.toContain('crudo');
  });

  it.each([
    ['ana', 'se cancela para todos'],
    ['beto', 'Tu lugar queda libre'],
  ])('al salir, a %s le avisa que «%s»', (username, message) => {
    dialog.open.mockReturnValue({ afterClosed: () => of(true) });
    api.leaveCup.mockReturnValue(of(undefined));
    const page = setup(cupOf(), username);
    page.click('Salir de la copa');
    expect(dialog.open.mock.calls[0][1].data.message).toContain(message);
    expect(api.leaveCup).toHaveBeenCalledWith('c1');
    expect(page.navigateByUrl).toHaveBeenCalledWith('/lobby/cups', { replaceUrl: true });
  });

  it('si cancela el diálogo, se queda', () => {
    dialog.open.mockReturnValue({ afterClosed: () => of(false) });
    setup(cupOf()).click('Salir de la copa');
    expect(api.leaveCup).not.toHaveBeenCalled();
  });

  it.each([
    [4, null],
    [5, 'Como son 5, en el sorteo 3 pasan directo a la semifinal.'],
    [7, 'Como son 7, en el sorteo uno pasa directo a la semifinal.'],
  ])('para %i jugadores, explica quiénes pasan directo: %s', (totalSlots, text) => {
    const { el } = setup(cupOf({ totalSlots }));
    const intro = el.textContent!.replace(/\s+/g, ' ');
    if (text) {
      expect(intro).toContain(text);
    } else {
      expect(intro).not.toContain('directo');
    }
  });

  it('en juego dice contra quién y lleva a la partida propia', () => {
    const page = setup(playingCup(), 'carla');
    expect(page.headline()).toBe('Te toca contra dani');
    expect(page.el.textContent).toContain('Es por la semifinal.');
    page.click('Ir a la partida');
    expect(page.navigate).toHaveBeenCalledWith(['/match', 'm2']);
  });

  it('quien pasó de ronda ve de quiénes sale su rival y puede mirarlos', () => {
    const page = setup(playingCup());
    expect(page.headline()).toBe('Pasaste a la final');
    expect(page.el.textContent).toContain('Te toca contra quien gane entre carla y dani.');
    page.click('Mirar');
    expect(page.navigate).toHaveBeenCalledWith(['/spectate', 'm2']);
  });

  it('quien perdió ve en qué ronda quedó afuera y puede mirar', () => {
    const { el, headline } = setup(playingCup(), 'beto');
    expect(headline()).toBe('Quedaste afuera en la semifinal');
    expect(el.querySelectorAll('.bracket__spectate')).toHaveLength(1);
  });

  it('con una partida propia esperando no ofrece mirar otras', () => {
    expect(setup(cupWithByes(), 'ana').el.querySelector('.bracket__spectate')).toBeNull();
  });

  it('el cuadro nombra cada ronda y dice en qué está cada cruce', () => {
    const { el } = setup(cupWithByes(), 'carla');
    const texts = (selector: string) =>
      [...el.querySelectorAll(selector)].map((n) => n.textContent!.replace(/\s+/g, ' ').trim());
    expect(texts('.bracket__title')).toEqual(['Cuartos de final', 'Semifinales', 'Final']);
    expect(texts('.bracket__status')).toEqual([
      'En juego',
      'Pasa directo',
      'Pasa directo',
      'Pasa directo',
      'Por jugar',
      'En juego',
      'Por jugar',
    ]);
    // El que pasa directo va solo en su cruce, sin un rival por definirse.
    const bye = el.querySelectorAll('.bracket__bout')[1];
    expect(bye.querySelectorAll('.bracket__player')).toHaveLength(1);
    expect(el.querySelectorAll('.bracket__bout--mine')).toHaveLength(2);
  });

  it('en el cuadro distingue quién ganó y quién perdió', () => {
    const { el } = setup(playingCup(), 'beto');
    expect(el.querySelector('.bracket__player--won')?.textContent).toContain('ana');
    expect(el.querySelector('.bracket__player--lost')?.textContent).toContain('beto (vos)');
    expect(el.querySelector('.bracket__status')?.textContent?.trim()).toBe('Pasó ana');
  });

  it.each([
    ['ana', 'Ganaste la copa', 'Ganaste'],
    ['beto', 'ana ganó la copa', 'Ganó ana'],
  ])('terminada, %s lee «%s» y en la final «%s»', (username, text, finalStatus) => {
    const cup = playingCup({ status: 'FINISHED', champion: 'ana' });
    cup.rounds[1].bouts = [
      boutOf(2, 0, 'ana', 'dani', { matchId: 'm3', winner: 'ana', status: 'FINISHED' }),
    ];
    const { el, headline } = setup(cup, username);
    expect(headline()).toBe(text);
    const statuses = el.querySelectorAll('.bracket__status');
    expect(statuses[statuses.length - 1].textContent?.trim()).toBe(finalStatus);
  });

  it('reconoce a un invitado aunque no tenga nombre de usuario', () => {
    const page = setup(playingCup({ status: 'FINISHED', champion: 'Invitado-12345678' }), null);
    expect(page.headline()).toBe('Ganaste la copa');
  });

  it('cancelada, avisa y ofrece otras copas', () => {
    const page = setup(cupOf());
    state.cancelled.set(true);
    page.fixture.detectChanges();
    expect(page.headline()).toBe('La copa se canceló');
    page.click('Ver otras copas');
    expect(page.navigateByUrl).toHaveBeenCalledWith('/lobby/cups');
  });

  it('si no carga, muestra copy propio y deja reintentar', () => {
    const page = setup(null);
    state.error.set(new HttpErrorResponse({ status: 422 }));
    page.fixture.detectChanges();
    expect(page.el.textContent).toContain('No estás anotado en esta copa.');
    page.click('Reintentar');
    expect(state.load).toHaveBeenCalled();
  });
});
