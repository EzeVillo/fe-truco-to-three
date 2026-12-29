import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import type { PublicLobbyStatus } from '../../../../shared/public-lobby/public-lobby.types';
import { MatchesApiService } from '../../../lobby/services/matches-api.service';
import type { PublicCupLobbyItem } from '../../models/cup.models';
import { CupsApiService } from '../../services/cups-api.service';
import { PublicCupLobbyStore } from '../../services/public-cup-lobby.store';
import { CupsLobbyPageComponent } from './cups-lobby-page.component';

const OPEN: PublicCupLobbyItem = {
  cupId: 'c1',
  host: 'ana',
  setsToPlay: 3,
  totalSlots: 4,
  occupiedSlots: 2,
  status: 'WAITING_FOR_PLAYERS',
  joinCode: 'COPA1234',
};

describe('CupsLobbyPageComponent', () => {
  const createCup = vi.fn();
  const joinByCode = vi.fn();
  const presence = signal<unknown>(null);
  const lobby = {
    items: signal<PublicCupLobbyItem[]>([]),
    status: signal<PublicLobbyStatus>('ready'),
    error: signal<unknown>(null),
    hasMore: signal(false),
    start: vi.fn(),
    loadMore: vi.fn(),
    retry: vi.fn(),
  };

  function setup() {
    TestBed.configureTestingModule({
      imports: [CupsLobbyPageComponent],
      providers: [
        provideRouter([]),
        { provide: CupsApiService, useValue: { createCup } },
        { provide: MatchesApiService, useValue: { joinByCode } },
        { provide: PresenceCoordinatorService, useValue: { presence } },
      ],
    });
    TestBed.overrideComponent(CupsLobbyPageComponent, {
      set: { providers: [{ provide: PublicCupLobbyStore, useValue: lobby }] },
    });
    const fixture = TestBed.createComponent(CupsLobbyPageComponent);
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

  it('muestra las copas abiertas y suma al jugador con un toque', () => {
    joinByCode.mockReturnValue(of({ targetType: 'CUP', targetId: 'c1' }));
    const { el, click, navigate } = setup();
    expect(lobby.start).toHaveBeenCalled();
    expect(el.textContent).toContain('Copa de ana');
    expect(el.textContent).toContain('2 de 4 jugadores');

    click('.public-cups__action');
    expect(joinByCode).toHaveBeenCalledWith('COPA1234');
    expect(navigate).toHaveBeenCalledWith(['/cup', 'c1']);
  });

  it('a la copa propia entra directo, sin volver a sumarse', () => {
    presence.set({ cup: { id: 'c1', status: 'WAITING_FOR_PLAYERS', currentMatchId: null } });
    const { el, click, navigate } = setup();
    expect(el.querySelector('.public-cups__action')?.textContent).toContain('Ir a tu copa');
    click('.public-cups__action');
    expect(joinByCode).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/cup', 'c1']);
  });

  it('si la copa se llenó, lo dice y no navega', () => {
    joinByCode.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const { el, click, navigate } = setup();
    click('.public-cups__action');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('se llenó justo antes');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('crea la copa con lo elegido y entra', () => {
    createCup.mockReturnValue(of({ cupId: 'nueva', joinCode: 'X', visibility: 'PUBLIC' }));
    const { el, click, navigate } = setup();
    expect(el.textContent).toContain('Crear copa privada');
    click('[aria-label="Copa pública, visible en el lobby"]');
    click('[aria-label="6 jugadores"]');
    click('[aria-label="Mejor de 5 sets"]');
    expect(el.textContent).toContain('Crear copa pública');
    click('.cups__cta');

    expect(createCup).toHaveBeenCalledWith({
      numberOfPlayers: 6,
      setsToPlay: 5,
      visibility: 'PUBLIC',
    });
    expect(navigate).toHaveBeenCalledWith(['/cup', 'nueva']);
  });

  it('permite elegir de 4 a 8 jugadores', () => {
    const options = [...setup().el.querySelectorAll('.player-count__option')];
    expect(options.map((o) => o.textContent?.trim())).toEqual(['4', '5', '6', '7', '8']);
  });

  it.each([
    ['CUP', ['/cup', 'x']],
    ['MATCH', ['/match', 'x']],
  ])('un código de %s lleva a %j', (targetType, route) => {
    joinByCode.mockReturnValue(of({ targetType, targetId: 'x' }));
    const { page, navigate } = setup();
    page.onJoinCodeInput(' abc ');
    page.onJoinByCode();
    expect(joinByCode).toHaveBeenCalledWith('abc');
    expect(navigate).toHaveBeenCalledWith(route);
  });

  it('mientras sigue en carrera en una copa explica por qué y no ofrece nada más', () => {
    presence.set({ cup: { id: 'l9', status: 'IN_PROGRESS', currentMatchId: null } });
    lobby.items.set([]);
    lobby.status.set('error');
    lobby.error.set(
      new HttpErrorResponse({ status: 422, error: { errorCode: 'PlayerBusyInCupException' } }),
    );
    const { el, fixture } = setup();
    expect(el.textContent).toContain('Seguís en carrera en una copa');
    expect(el.querySelectorAll('.current-tournament')).toHaveLength(1);
    expect(el.querySelector('.cups__panel')).toBeNull();
    expect(lobby.retry).not.toHaveBeenCalled();

    // Al terminar la copa, la página se recarga sola.
    presence.set({ cup: null });
    fixture.detectChanges();
    expect(lobby.retry).toHaveBeenCalledOnce();
  });

  it('sin copas abiertas invita a crear una; con error deja reintentar', () => {
    lobby.items.set([]);
    const { el, fixture } = setup();
    expect(el.textContent).toContain('Ahora no hay copas abiertas');

    lobby.status.set('error');
    fixture.detectChanges();
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Reintentar'))!.click();
    expect(lobby.retry).toHaveBeenCalled();
  });
});
