import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthStore } from '../../../../core/auth/auth.store';
import { AudioPlaybackService } from '../../../../core/services/audio-playback.service';
import type { SetResultAction } from '../../components/set-result-dialog/set-result-dialog.component';
import { ScorerStore } from '../../services/scorer.store';
import { CLOSE_DELAY_MS, ScorerPageComponent } from './scorer-page.component';

describe('ScorerPageComponent', () => {
  let fixture: ComponentFixture<ScorerPageComponent>;
  let closed: Subject<SetResultAction | undefined>;
  let open: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => undefined);

    open = vi.fn(() => {
      closed = new Subject();
      return { afterClosed: () => closed, close: vi.fn() };
    });
    TestBed.configureTestingModule({
      imports: [ScorerPageComponent],
      providers: [
        provideRouter([]),
        { provide: MatDialog, useValue: { open, closeAll: vi.fn() } },
        { provide: AudioPlaybackService, useValue: { preload: vi.fn(), play: vi.fn() } },
        { provide: AuthStore, useValue: { isAuthenticated: () => false } },
      ],
    });
    fixture = TestBed.createComponent(ScorerPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function el(): HTMLElement {
    return fixture.nativeElement;
  }

  function clickText(text: string): void {
    const button = [...el().querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    button!.click();
    fixture.detectChanges();
  }

  function tap(side: 'Nosotros' | 'Ellos', times = 1): void {
    for (let i = 0; i < times; i++) {
      el()
        .querySelector<HTMLButtonElement>(`[aria-label="Sumar un punto a ${side}"]`)!
        .dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
      fixture.detectChanges();
    }
  }

  function subtractButton(side: 'Nosotros' | 'Ellos'): HTMLButtonElement {
    return el().querySelector(`[aria-label="Restar un punto a ${side}"]`)!;
  }

  it('arranca al mejor de 3 y muestra las dos columnas', () => {
    clickText('Empezar a anotar');
    expect(el().querySelector('.scorer__format')?.textContent).toBe('Mejor de 3');
    expect(el().querySelectorAll('.scorer__side').length).toBe(2);
  });

  it('con 3 justos espera antes de cerrar el set', () => {
    clickText('Empezar a anotar');
    tap('Nosotros', 3);
    expect(el().textContent).toContain('¿Nos pasamos? Tocá otra vez');

    vi.advanceTimersByTime(CLOSE_DELAY_MS - 1);
    expect(open).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(open.mock.calls[0][1].data).toMatchObject({ winner: 'us', busted: null });
  });

  it('si se toca de nuevo durante la espera, se quema y el set es del rival', () => {
    clickText('Empezar a anotar');
    tap('Nosotros', 3);
    vi.advanceTimersByTime(CLOSE_DELAY_MS - 1);
    tap('Nosotros');
    expect(el().textContent).toContain('¡Quemado!');

    vi.advanceTimersByTime(CLOSE_DELAY_MS);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][1].data).toMatchObject({ winner: 'them', busted: 'us' });
  });

  it('la barra de la espera vuelve a empezar cuando cambia el puntaje', () => {
    clickText('Empezar a anotar');
    tap('Nosotros', 3);
    const bar = el().querySelector('.scorer__countdown');
    tap('Nosotros');
    const restarted = el().querySelector('.scorer__countdown');
    expect(restarted).toBeTruthy();
    expect(restarted).not.toBe(bar);
  });

  it('restar durante la espera cancela el cierre', () => {
    clickText('Empezar a anotar');
    tap('Ellos', 3);
    subtractButton('Ellos').click();
    fixture.detectChanges();
    vi.advanceTimersByTime(CLOSE_DELAY_MS * 2);
    expect(open).not.toHaveBeenCalled();
    expect(TestBed.inject(ScorerStore).score().them.points).toBe(2);
  });

  it('cada lado tiene su botón de restar, apagado si está en cero', () => {
    clickText('Empezar a anotar');
    tap('Nosotros');
    expect(subtractButton('Nosotros').disabled).toBe(false);
    expect(subtractButton('Ellos').disabled).toBe(true);
  });

  it('juega la partida completa y vuelve a empezar con el mismo formato', () => {
    clickText('Empezar a anotar');
    tap('Nosotros', 3);
    vi.advanceTimersByTime(CLOSE_DELAY_MS);
    closed.next('next-set');
    fixture.detectChanges();
    expect(el().querySelector('.scorer__sets')?.textContent).toContain('1 set ganado');

    tap('Ellos', 4);
    vi.advanceTimersByTime(CLOSE_DELAY_MS);
    expect(open.mock.calls[1][1].data).toMatchObject({ winner: 'us', matchFinished: true });
    closed.next('rematch');
    fixture.detectChanges();

    const store = TestBed.inject(ScorerStore);
    expect(store.format()).toBe('BEST_OF_3');
    expect(store.score().us).toEqual({ points: 0, sets: 0 });
  });

  it('pregunta antes de borrar una partida empezada', () => {
    clickText('Empezar a anotar');
    tap('Ellos');
    clickText('Partida nueva');
    expect(open).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(ScorerStore).started()).toBe(true);
  });
});
