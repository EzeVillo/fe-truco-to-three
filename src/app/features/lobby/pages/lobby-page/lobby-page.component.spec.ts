import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { routes } from '../../../../app.routes';
import { PresenceCoordinatorService } from '../../../../core/services/presence-coordinator.service';
import { LobbyPageComponent } from './lobby-page.component';

describe('LobbyPageComponent', () => {
  const presence = signal<unknown>(null);

  beforeEach(() => {
    presence.set(null);
    TestBed.configureTestingModule({
      imports: [LobbyPageComponent],
      providers: [
        provideRouter([]),
        provideAnimationsAsync(),
        { provide: PresenceCoordinatorService, useValue: { presence } },
      ],
    });
  });

  it.each([
    ['Jugar contra bots', '/lobby/vs-bots'],
    ['Modo campaña', '/lobby/campaign'],
    ['Mirar dos bots', '/lobby/bots-duel'],
    ['Partida rápida', '/lobby/quick-match'],
    ['Jugar online', '/lobby/online'],
    ['Ligas', '/lobby/leagues'],
    ['Anotador', '/anotador'],
  ])('"%s" navega a %s', (title, url) => {
    const fixture = TestBed.createComponent(LobbyPageComponent);
    const navSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    const option = fixture.debugElement
      .queryAll(By.css('.lobby__option'))
      .find((el) => el.nativeElement.textContent.includes(title));
    option!.nativeElement.click();

    expect(navSpy).toHaveBeenCalledWith(url);
  });

  it('destaca una sola opción: jugar contra bots', () => {
    const fixture = TestBed.createComponent(LobbyPageComponent);
    fixture.detectChanges();

    const main = fixture.debugElement.queryAll(By.css('.lobby__option--main'));
    expect(main.length).toBe(1);
    expect(main[0].nativeElement.textContent).toContain('Jugar contra bots');
  });

  it('separa mirar bots de los modos en los que se juega', () => {
    const fixture = TestBed.createComponent(LobbyPageComponent);
    fixture.detectChanges();

    const groups = fixture.debugElement.queryAll(By.css('.lobby__group')).map((group) => ({
      title: group.query(By.css('.lobby__group-title')).nativeElement.textContent.trim(),
      options: group
        .queryAll(By.css('.lobby__option-title'))
        .map((option) => option.nativeElement.textContent.trim()),
    }));

    expect(groups).toEqual([
      { title: 'Contra bots', options: ['Jugar contra bots', 'Modo campaña'] },
      { title: 'Con otra persona', options: ['Partida rápida', 'Jugar online', 'Ligas'] },
      { title: 'En la mesa', options: ['Anotador'] },
      { title: 'Para mirar', options: ['Mirar dos bots'] },
    ]);
  });

  it('sólo ofrece volver a la liga a quien está anotado en una', () => {
    const fixture = TestBed.createComponent(LobbyPageComponent);
    fixture.detectChanges();
    const link = () => fixture.nativeElement.querySelector('.current-league') as HTMLElement | null;
    expect(link()).toBeNull();

    presence.set({ league: { id: 'l1', status: 'IN_PROGRESS', currentMatchId: null } });
    fixture.detectChanges();

    expect(link()?.getAttribute('href')).toBe('/league/l1');
    expect(link()?.textContent).toContain('Se está jugando');
  });

  it('enlaza a las reglas de la variante', () => {
    const fixture = TestBed.createComponent(LobbyPageComponent);
    fixture.detectChanges();

    const link = fixture.debugElement.query(By.css('.lobby__rules'));
    expect(link.nativeElement.getAttribute('href')).toBe('/reglas');
  });

  it('la ruta de reglas está en /reglas (accesible sin auth)', () => {
    const rulesRoutes = routes.filter(
      (route) => route.path?.includes('reglas') || route.path?.includes('rules'),
    );

    expect(rulesRoutes.map((route) => route.path)).toEqual(['reglas']);
  });
});
