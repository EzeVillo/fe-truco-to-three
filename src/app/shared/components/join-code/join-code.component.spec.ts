import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ShareService } from '../../services/share.service';
import { JoinCodeComponent } from './join-code.component';

function setup(share: Partial<ShareService>) {
  TestBed.configureTestingModule({
    imports: [JoinCodeComponent],
    providers: [{ provide: ShareService, useValue: share }],
  });
  const fixture = TestBed.createComponent(JoinCodeComponent);
  fixture.componentRef.setInput('code', 'ABC123');
  fixture.componentRef.setInput('codeLabel', 'Código de la liga');
  fixture.componentRef.setInput('shareText', 'Sumate a mi liga');
  fixture.detectChanges();
  return fixture;
}

describe('JoinCodeComponent', () => {
  it('copiar usa el portapapeles y avisa', async () => {
    const copy = vi.fn().mockResolvedValue(true);
    const fixture = setup({ copy });

    await fixture.componentInstance.onCopy();
    fixture.detectChanges();

    expect(copy).toHaveBeenCalledWith('ABC123');
    expect(fixture.nativeElement.querySelector('.join-code__copy').textContent).toContain(
      '¡Copiado!',
    );
  });

  it('si no se pudo copiar, no dice que se copió', async () => {
    const fixture = setup({ copy: vi.fn().mockResolvedValue(false) });

    await fixture.componentInstance.onCopy();

    expect(fixture.componentInstance.copied()).toBe(false);
  });

  it('comparte la URL de invitación con su mensaje', async () => {
    const share = vi.fn().mockResolvedValue(true);
    const fixture = setup({ share });

    await fixture.componentInstance.onShareLink();

    expect(share).toHaveBeenCalledWith(expect.stringContaining('/join/ABC123'), 'Sumate a mi liga');
    expect(fixture.componentInstance.shareLinkLabel()).toBe('¡Compartido!');
  });

  it('sin menú de compartir, copia el enlace', async () => {
    const copy = vi.fn().mockResolvedValue(true);
    const fixture = setup({ copy, share: vi.fn().mockResolvedValue(false) });

    await fixture.componentInstance.onShareLink();

    expect(copy).toHaveBeenCalledWith(expect.stringContaining('/join/ABC123'));
    expect(fixture.componentInstance.shareLinkLabel()).toBe('¡Enlace copiado!');
  });
});
