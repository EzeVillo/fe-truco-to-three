import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { routes } from '../../../../app.routes';
import { LobbyPageComponent } from './lobby-page.component';

describe('LobbyPageComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LobbyPageComponent],
      providers: [provideRouter([]), provideAnimationsAsync()],
    });
  });

  it.each([
    ['Jugar contra bots', '/lobby/vs-bots'],
    ['Modo campaña', '/lobby/campaign'],
    ['Mirar dos bots', '/lobby/bots-duel'],
    ['Partida rápida', '/lobby/quick-match'],
    ['Jugar online', '/lobby/online'],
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
      { title: 'Con otra persona', options: ['Partida rápida', 'Jugar online'] },
      { title: 'En la mesa', options: ['Anotador'] },
      { title: 'Para mirar', options: ['Mirar dos bots'] },
    ]);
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
