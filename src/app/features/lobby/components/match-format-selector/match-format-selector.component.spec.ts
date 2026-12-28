import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { Component, signal } from '@angular/core';
import { MatchFormatSelectorComponent } from './match-format-selector.component';
import type { MatchFormat } from '../../../../core/models/match.models';

describe('MatchFormatSelectorComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MatchFormatSelectorComponent],
      providers: [provideAnimationsAsync()],
    });
  });

  it('renderiza las 3 opciones (BEST_OF_1, BEST_OF_3, BEST_OF_5)', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    expect(options.length).toBe(3);
  });

  it('el contenedor tiene role="radiogroup" y aria-label correcto', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const group = fixture.debugElement.query(By.css('.match-format'));
    expect(group.nativeElement.getAttribute('role')).toBe('radiogroup');
    expect(group.nativeElement.getAttribute('aria-label')).toBe('Cantidad de sets');
  });

  it('la opción activa tiene aria-checked="true" y la clase --active', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    TestBed.flushEffects();
    fixture.detectChanges();

    // Default: BEST_OF_3
    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    const best3 = options.find((o) =>
      (o.nativeElement as HTMLElement).textContent?.includes('Mejor de 3'),
    );
    expect(best3).toBeTruthy();
    expect(best3!.nativeElement.getAttribute('aria-checked')).toBe('true');
    expect(
      (best3!.nativeElement as HTMLElement).classList.contains('match-format__option--active'),
    ).toBe(true);
  });

  it('las opciones inactivas tienen aria-checked="false"', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    TestBed.flushEffects();
    fixture.detectChanges();

    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    const inactive = options.filter(
      (o) => (o.nativeElement as HTMLElement).getAttribute('aria-checked') === 'false',
    );
    expect(inactive.length).toBe(2);
  });

  it('cada opción tiene role="radio"', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    for (const opt of options) {
      expect((opt.nativeElement as HTMLElement).getAttribute('role')).toBe('radio');
    }
  });

  it('click en una opción emite formatChange con el valor correcto', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.formatChange.subscribe(spy);

    fixture.componentInstance.select('BEST_OF_5');

    expect(spy).toHaveBeenCalledWith('BEST_OF_5');
  });

  it('emite formatChange con BEST_OF_1 al hacer click en la opción correspondiente', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.formatChange.subscribe(spy);

    fixture.componentInstance.select('BEST_OF_1');

    expect(spy).toHaveBeenCalledWith('BEST_OF_1');
  });

  it('los labels visibles son "Mejor de 1", "Mejor de 3", "Mejor de 5"', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    const labels = options.map((o) => (o.nativeElement as HTMLElement).textContent?.trim());
    expect(labels).toContain('Mejor de 1');
    expect(labels).toContain('Mejor de 3');
    expect(labels).toContain('Mejor de 5');
  });

  it('los aria-labels son "Mejor de 1 set", "Mejor de 3 sets", "Mejor de 5 sets"', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const options = fixture.debugElement.queryAll(By.css('.match-format__option'));
    const ariaLabels = options.map((o) =>
      (o.nativeElement as HTMLElement).getAttribute('aria-label'),
    );
    expect(ariaLabels).toContain('Mejor de 1 set');
    expect(ariaLabels).toContain('Mejor de 3 sets');
    expect(ariaLabels).toContain('Mejor de 5 sets');
  });

  it('sólo los valores BEST_OF_1, BEST_OF_3, BEST_OF_5 están presentes (reglas de juego)', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    const options = fixture.componentInstance.options.map((o) => o.value);
    expect(options).toEqual(['BEST_OF_1', 'BEST_OF_3', 'BEST_OF_5']);
    expect(options).not.toContain('BEST_OF_2');
    expect(options).not.toContain('BEST_OF_4');
  });

  it('por defecto el formato seleccionado es BEST_OF_3', () => {
    const fixture = TestBed.createComponent(MatchFormatSelectorComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.format()).toBe('BEST_OF_3');
  });
});
