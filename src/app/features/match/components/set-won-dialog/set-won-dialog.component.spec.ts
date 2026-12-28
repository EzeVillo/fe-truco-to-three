import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  bustedSide,
  SetWonDialogComponent,
  type SetWonDialogData,
} from './set-won-dialog.component';

describe('SetWonDialogComponent', () => {
  function render(data: Partial<SetWonDialogData>): HTMLElement {
    TestBed.configureTestingModule({
      imports: [SetWonDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: { close: () => undefined } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            playerName: 'juancho',
            opponentName: 'martina',
            playerSetsWon: 0,
            opponentSetsWon: 1,
            setsToPlay: 3,
            setNumber: 1,
            matchFinished: false,
            localWonMatch: false,
            ...data,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SetWonDialogComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it.each([
    [{ busted: 'player' }, 'Te pasaste de 3'],
    [{ busted: 'opponent' }, 'martina se pasó de 3'],
    [{ busted: 'player', spectatorMode: true }, 'juancho se pasó de 3'],
  ] as const)('con %o muestra el fósforo quemado y "%s"', (data, text) => {
    const el = render(data);
    // El de icon.svg lleva un borde del color del marcador, que acá se vería verde.
    expect(el.querySelector('.tally__burnt')?.getAttribute('href')).toBe(
      'logo.svg#fosforo-quemado',
    );
    expect(el.querySelector('.set-won__busted-text')?.textContent).toBe(text);
  });

  it('si nadie se pasó no muestra fósforos', () => {
    expect(render({}).querySelector('app-tally')).toBeNull();
  });

  it('bustedSide sólo marca al que superó 3', () => {
    expect(bustedSide(4, 0)).toBe('player');
    expect(bustedSide(2, 5)).toBe('opponent');
    expect(bustedSide(3, 2)).toBeUndefined();
  });
});
