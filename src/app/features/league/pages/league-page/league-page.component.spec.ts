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
import type { LeagueState } from '../../models/league.models';
import { LeagueStateService } from '../../services/league-state.service';
import { LeaguesApiService } from '../../services/leagues-api.service';
import { fixtureOf, leagueOf, playingLeague } from '../../testing/league.fixtures';
import { LeaguePageComponent } from './league-page.component';

describe('LeaguePageComponent', () => {
  const api = { startLeague: vi.fn(), leaveLeague: vi.fn() };
  const dialog = { open: vi.fn() };
  const chat = { panelOpen: signal(false), enterLeague: vi.fn(), leave: vi.fn() };
  const state = {
    state: signal<LeagueState | null>(null),
    loading: signal(false),
    error: signal<unknown>(null),
    cancelled: signal(false),
    start: vi.fn(),
    load: vi.fn(),
    refresh: vi.fn(),
  };

  function setup(league: LeagueState | null, username: string | null = 'ana') {
    state.state.set(league);
    TestBed.configureTestingModule({
      imports: [LeaguePageComponent],
      providers: [
        provideRouter([]),
        { provide: LeaguesApiService, useValue: api },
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
          useValue: { paramMap: of(convertToParamMap({ leagueId: 'l1' })) },
        },
      ],
    });
    TestBed.overrideComponent(LeaguePageComponent, {
      set: { providers: [{ provide: LeagueStateService, useValue: state }] },
    });
    const fixture = TestBed.createComponent(LeaguePageComponent);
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

  it('mientras faltan jugadores se puede invitar amigos a la liga, salvo siendo invitado', () => {
    const { fixture } = setup(leagueOf(), 'beto');
    const invite = fixture.debugElement.query(By.directive(InviteFriendsComponent))
      .componentInstance as InviteFriendsComponent;
    expect([invite.targetType(), invite.targetId()]).toEqual(['LEAGUE', 'l1']);

    TestBed.resetTestingModule();
    expect(setup(leagueOf(), null).el.querySelector('app-invite-friends')).toBeNull();

    TestBed.resetTestingModule();
    const full = leagueOf({ status: 'WAITING_FOR_START', occupiedSlots: 3 });
    expect(setup(full).el.querySelector('app-invite-friends')).toBeNull();
  });

  it('abre el chat de la liga sólo mientras se juega', () => {
    const { fixture } = setup(leagueOf());
    expect(chat.enterLeague).not.toHaveBeenCalled();

    state.state.set(playingLeague());
    fixture.detectChanges();
    expect(chat.enterLeague).toHaveBeenCalledExactlyOnceWith('l1');

    chat.leave.mockClear();
    state.state.set(playingLeague({ status: 'FINISHED' }));
    fixture.detectChanges();
    expect(chat.leave).toHaveBeenCalledOnce();
  });

  it('en espera muestra cuántos faltan, el código y los lugares libres', () => {
    const { el, headline } = setup(leagueOf(), 'beto');
    expect(state.start).toHaveBeenCalledWith('l1');
    expect(headline()).toBe('Falta 1 jugador');
    expect(el.textContent).toContain('LIGA1234');
    expect(el.textContent).toContain('Lugar libre');
    expect(el.textContent).toContain('la empieza ana');
    expect(el.textContent).not.toContain('Empezar la liga');
  });

  it('completa, quien la creó la empieza', () => {
    api.startLeague.mockReturnValue(of(undefined));
    const page = setup(playingLeague({ status: 'WAITING_FOR_START', canStart: true }));
    expect(page.headline()).toBe('Ya están todos');
    expect(page.el.textContent).toContain('Podés empezar cuando quieras.');
    page.click('Empezar la liga');
    expect(api.startLeague).toHaveBeenCalledWith('l1');
    expect(state.refresh).toHaveBeenCalled();
  });

  it('si no se pudo empezar, lo explica con copy propio', () => {
    api.startLeague.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { message: 'crudo' } })),
    );
    const page = setup(playingLeague({ status: 'WAITING_FOR_START', canStart: true }));
    page.click('Empezar la liga');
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
    api.leaveLeague.mockReturnValue(of(undefined));
    const page = setup(leagueOf(), username);
    page.click('Salir de la liga');
    expect(dialog.open.mock.calls[0][1].data.message).toContain(message);
    expect(api.leaveLeague).toHaveBeenCalledWith('l1');
    expect(page.navigateByUrl).toHaveBeenCalledWith('/lobby/leagues', { replaceUrl: true });
  });

  it('si cancela el diálogo, se queda', () => {
    dialog.open.mockReturnValue({ afterClosed: () => of(false) });
    setup(leagueOf()).click('Salir de la liga');
    expect(api.leaveLeague).not.toHaveBeenCalled();
  });

  it('en juego lleva a la partida propia y marca al jugador en la tabla', () => {
    const page = setup(playingLeague());
    expect(page.headline()).toBe('Te toca contra carla');
    page.click('Ir a la partida');
    expect(page.navigate).toHaveBeenCalledWith(['/match', 'm2']);
    expect(page.el.querySelector('.standings__row--viewer')?.textContent).toContain('ana');
  });

  it('a quien perdió por tiempo las que le quedaban no le dice que las jugó', () => {
    const { headline, el } = setup(
      playingLeague({
        matchdays: [
          {
            matchdayNumber: 1,
            fixtures: [
              fixtureOf('ana', 'beto', { matchId: null, winner: 'beto', status: 'FINISHED' }),
            ],
          },
        ],
      }),
    );
    expect(headline()).toBe('Quedaste afuera de la liga');
    expect(el.textContent).not.toContain('Ya jugaste todas tus partidas');
  });

  it('en las fechas distingue ganadas, en juego, por jugar y libres', () => {
    const { el } = setup(playingLeague());
    const statuses = [...el.querySelectorAll('.matchdays__status')].map((s) =>
      s.textContent?.trim(),
    );
    expect(statuses).toEqual(['Ganaste', 'Libre', 'En juego', 'Libre', 'Por jugar', 'Libre']);
  });

  it('quien está libre puede mirar la partida ajena en juego', () => {
    const page = setup(playingLeague(), 'beto');
    expect(page.el.querySelectorAll('.matchdays__spectate')).toHaveLength(1);
    page.click('Mirar');
    expect(page.navigate).toHaveBeenCalledWith(['/spectate', 'm2']);
  });

  it('con una partida propia esperando no ofrece mirar otras', () => {
    const league = playingLeague();
    league.matchdays[1].fixtures[1] = fixtureOf('beto', 'dani', {
      matchId: 'm9',
      status: 'PENDING',
    });
    expect(setup(league).el.querySelector('.matchdays__spectate')).toBeNull();

    TestBed.resetTestingModule();
    expect(setup(league, 'eva').el.querySelectorAll('.matchdays__spectate')).toHaveLength(2);
  });

  it.each([
    ['ana', ['ana'], 'Ganaste la liga'],
    ['beto', ['ana'], 'ana ganó la liga'],
    ['beto', ['ana', 'beto'], 'Compartís el primer puesto con ana'],
    ['carla', ['ana', 'beto'], 'ana y beto comparten el primer puesto'],
  ])('terminada, %s con campeones %j lee «%s»', (username, winners, text) => {
    expect(setup(playingLeague({ status: 'FINISHED', winners }), username).headline()).toBe(text);
  });

  it('reconoce a un invitado aunque no tenga nombre de usuario', () => {
    const page = setup(playingLeague({ status: 'FINISHED', winners: ['Invitado-12345678'] }), null);
    expect(page.headline()).toBe('Ganaste la liga');
  });

  it('cancelada, avisa y ofrece otras ligas', () => {
    const page = setup(leagueOf());
    state.cancelled.set(true);
    page.fixture.detectChanges();
    expect(page.headline()).toBe('La liga se canceló');
    page.click('Ver otras ligas');
    expect(page.navigateByUrl).toHaveBeenCalledWith('/lobby/leagues');
  });

  it('si no carga, muestra copy propio y deja reintentar', () => {
    const page = setup(null);
    state.error.set(new HttpErrorResponse({ status: 422 }));
    page.fixture.detectChanges();
    expect(page.el.textContent).toContain('No estás anotado en esta liga.');
    page.click('Reintentar');
    expect(state.load).toHaveBeenCalled();
  });
});
