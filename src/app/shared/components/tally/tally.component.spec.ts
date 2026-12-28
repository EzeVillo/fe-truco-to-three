import { TestBed } from '@angular/core/testing';
import { TallyComponent } from './tally.component';

describe('TallyComponent', () => {
  function render(points: number): HTMLElement {
    const fixture = TestBed.createComponent(TallyComponent);
    fixture.componentRef.setInput('points', points);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it.each([0, 1, 2, 3])('con %i puntos deja sin pintar los que faltan para 3', (points) => {
    const el = render(points);
    expect(el.querySelectorAll('.tally__match').length).toBe(3);
    expect(el.querySelectorAll('.tally__match--pending').length).toBe(3 - points);
    expect(el.querySelector('.tally__burnt')).toBeNull();
  });

  it('al pasarse de 3 agrega el fósforo quemado', () => {
    const el = render(4);
    expect(el.querySelectorAll('.tally__match--pending').length).toBe(0);
    expect(el.querySelector('.tally__burnt')).toBeTruthy();
  });
});
