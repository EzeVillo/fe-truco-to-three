import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { BotPersonality } from '../../../../core/models/bot.models';
import { BotCardComponent } from './bot-card.component';

describe('BotCardComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [BotCardComponent] });
  });

  it('renderiza el nombre y las iniciales sobre un círculo de color', () => {
    const fixture = TestBed.createComponent(BotCardComponent);
    fixture.componentRef.setInput('bot', { botId: 'abc-123', name: 'El Mentiroso' });
    fixture.componentRef.setInput('selected', false);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('El Mentiroso');

    const avatar = fixture.debugElement.query(By.css('.bot-card__avatar'));
    expect(avatar.nativeElement.textContent.trim()).toBe('EM');
    expect((avatar.nativeElement.style.backgroundColor as string).length).toBeGreaterThan(0);
  });

  it('aria-pressed refleja el input selected', () => {
    const fixture = TestBed.createComponent(BotCardComponent);
    fixture.componentRef.setInput('bot', { botId: 'b1', name: 'Bot' });
    fixture.componentRef.setInput('selected', true);
    fixture.detectChanges();

    const btn = fixture.debugElement.query(By.css('button'));
    expect(btn.nativeElement.getAttribute('aria-pressed')).toBe('true');
    expect(btn.nativeElement.classList.contains('bot-card--selected')).toBe(true);
  });

  it('emite select con el botId al click', () => {
    const fixture = TestBed.createComponent(BotCardComponent);
    fixture.componentRef.setInput('bot', { botId: 'b1', name: 'Bot' });
    fixture.componentRef.setInput('selected', false);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.select.subscribe(spy);

    fixture.debugElement.query(By.css('button')).nativeElement.click();

    expect(spy).toHaveBeenCalledWith('b1');
  });

  it('fallback "Bot anónimo" cuando el nombre viene vacío', () => {
    const fixture = TestBed.createComponent(BotCardComponent);
    fixture.componentRef.setInput('bot', { botId: 'b1', name: '' });
    fixture.componentRef.setInput('selected', false);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bot anónimo');
  });

  const PERSONALITY = {
    mentiroso: 90,
    pescador: 20,
    temerario: 70,
    envidoso: 50,
    aguantador: 30,
    pragmatico: 70,
  };

  function renderWith(personality: BotPersonality, selected: boolean): string {
    const fixture = TestBed.createComponent(BotCardComponent);
    fixture.componentRef.setInput('bot', { botId: 'b1', name: 'Bot', personality });
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('muestra los rasgos, con pragmático, sólo en el bot elegido', () => {
    expect(renderWith(PERSONALITY, false)).not.toContain('Mentiroso');
    const text = renderWith(PERSONALITY, true);
    expect(text).toMatch(/Mentiroso\s*90/);
    expect(text).toMatch(/Pragmático\s*70/);
  });

  it('un rasgo en 0 no dibuja fósforo', () => {
    const fixture = TestBed.createComponent(BotCardComponent);
    const personality = { ...PERSONALITY, mentiroso: 0, pescador: 0 };
    fixture.componentRef.setInput('bot', { botId: 'b1', name: 'Bot', personality });
    fixture.componentRef.setInput('selected', true);
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('.bot-card__trait'))).toHaveLength(6);
    expect(fixture.debugElement.queryAll(By.css('.bot-card__match'))).toHaveLength(4);
  });

  it('no muestra pragmático si el backend todavía no lo manda', () => {
    const { pragmatico: _, ...old } = PERSONALITY;
    expect(renderWith(old, true)).not.toContain('Pragmático');
  });
});
