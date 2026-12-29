import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import type { PublicLobbyStatus } from '../../../../shared/public-lobby/public-lobby.types';
import { MatchesApiService } from '../../../lobby/services/matches-api.service';
import type { PublicLeagueLobbyItem } from '../../models/league.models';
import { LeaguesApiService } from '../../services/leagues-api.service';
import { PublicLeagueLobbyStore } from '../../services/public-league-lobby.store';
import { LeaguesLobbyPageComponent } from './leagues-lobby-page.component';

const OPEN: PublicLeagueLobbyItem = {
  leagueId: 'l1',
  host: 'ana',
  setsToPlay: 3,
  totalSlots: 4,
  occupiedSlots: 2,
  status: 'WAITING_FOR_PLAYERS',
  joinCode: 'LIGA1234',
};

describe('LeaguesLobbyPageComponent', () => {
  const createLeague = vi.fn();
  const joinByCode = vi.fn();
  const presence = signal<unknown>(null);
  const lobby = {
    items: signal<PublicLeagueLobbyItem[]>([]),
    status: signal<PublicLobbyStatus>('ready'),
    error: signal<unknown>(null),
    hasMore: signal(false),
    start: vi.fn(),
    loadMore: vi.fn(),
    retry: vi.fn(),
  };

  function setup() {
    TestBed.configureTestingModule({
      imports: [LeaguesLobbyPageComponent],
      providers: [
        provideRouter([]),
        { provide: LeaguesApiService, useValue: { createLeague } },
        { provide: MatchesApiService, useValue: { joinByCode } },
        { provide: PresenceCoordinatorService, useValue: { presence } },
      ],
    });
    TestBed.overrideComponent(LeaguesLobbyPageComponent, {
      set: { providers: [{ provide: PublicLeagueLobbyStore, useValue: lobby }] },
    });
    const fixture = TestBed.createComponent(LeaguesLobbyPageComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      page: fixture.componentInstance,
      navigate: vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true),
      click: (selector: string) => {
        el.querySelector<HTMLElement>(selector)!.click();
        fixture.detectChanges();
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    presence.set(null);
    lobby.items.set([OPEN]);
    lobby.status.set('ready');
    lobby.error.set(null);
  });

  it('muestra las ligas abiertas y suma al jugador con un toque', () => {
    joinByCode.mockReturnValue(of({ targetType: 'LEAGUE', targetId: 'l1' }));
    const { el, click, navigate } = setup();
    expect(lobby.start).toHaveBeenCalled();
    expect(el.textContent).toContain('Liga de ana');
    expect(el.textContent).toContain('2 de 4 jugadores');

    click('.public-leagues__action');
    expect(joinByCode).toHaveBeenCalledWith('LIGA1234');
    expect(navigate).toHaveBeenCalledWith(['/league', 'l1']);
  });

  it('a la liga propia entra directo, sin volver a sumarse', () => {
    presence.set({ league: { id: 'l1', status: 'WAITING_FOR_PLAYERS', currentMatchId: null } });
    const { el, click, navigate } = setup();
    expect(el.querySelector('.public-leagues__action')?.textContent).toContain('Ir a tu liga');
    click('.public-leagues__action');
    expect(joinByCode).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/league', 'l1']);
  });

  it('si la liga se llenó, lo dice y no navega', () => {
    joinByCode.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const { el, click, navigate } = setup();
    click('.public-leagues__action');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('se llenó justo antes');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('crea la liga con lo elegido y entra', () => {
    createLeague.mockReturnValue(of({ leagueId: 'nueva', joinCode: 'X', visibility: 'PUBLIC' }));
    const { el, click, navigate } = setup();
    expect(el.textContent).toContain('Crear liga privada');
    click('[aria-label="Liga pública, visible en el lobby"]');
    click('[aria-label="6 jugadores"]');
    click('[aria-label="Mejor de 5 sets"]');
    expect(el.textContent).toContain('Crear liga pública');
    click('.leagues__cta');

    expect(createLeague).toHaveBeenCalledWith({
      numberOfPlayers: 6,
      setsToPlay: 5,
      visibility: 'PUBLIC',
    });
    expect(navigate).toHaveBeenCalledWith(['/league', 'nueva']);
  });

  it('permite elegir de 3 a 8 jugadores', () => {
    const options = [...setup().el.querySelectorAll('.player-count__option')];
    expect(options.map((o) => o.textContent?.trim())).toEqual(['3', '4', '5', '6', '7', '8']);
  });

  it.each([
    ['LEAGUE', ['/league', 'x']],
    ['MATCH', ['/match', 'x']],
  ])('un código de %s lleva a %j', (targetType, route) => {
    joinByCode.mockReturnValue(of({ targetType, targetId: 'x' }));
    const { page, navigate } = setup();
    page.onJoinCodeInput(' abc ');
    page.onJoinByCode();
    expect(joinByCode).toHaveBeenCalledWith('abc');
    expect(navigate).toHaveBeenCalledWith(route);
  });

  it('mientras debe partidas de liga explica por qué y no ofrece nada más', () => {
    presence.set({ league: { id: 'l9', status: 'IN_PROGRESS', currentMatchId: null } });
    lobby.items.set([]);
    lobby.status.set('error');
    lobby.error.set(
      new HttpErrorResponse({ status: 422, error: { errorCode: 'PlayerBusyInLeagueException' } }),
    );
    const { el, fixture } = setup();
    expect(el.textContent).toContain('Tenés partidas pendientes en una liga');
    expect(el.querySelectorAll('.current-tournament')).toHaveLength(1);
    expect(el.querySelector('.leagues__panel')).toBeNull();
    expect(lobby.retry).not.toHaveBeenCalled();

    // Al terminar la liga, la página se recarga sola.
    presence.set({ league: null });
    fixture.detectChanges();
    expect(lobby.retry).toHaveBeenCalledOnce();
  });

  it('sin ligas abiertas invita a crear una; con error deja reintentar', () => {
    lobby.items.set([]);
    const { el, fixture } = setup();
    expect(el.textContent).toContain('Ahora no hay ligas abiertas');

    lobby.status.set('error');
    fixture.detectChanges();
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Reintentar'))!.click();
    expect(lobby.retry).toHaveBeenCalled();
  });
});
