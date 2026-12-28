import type { SetWonDialogData } from '../components/set-won-dialog/set-won-dialog.component';

// Caso 1: Primer set ganado, mejor de 3. Vas 1–0. Partida continúa.
export const mockSetWonFirstSet: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 1,
  opponentSetsWon: 0,
  setsToPlay: 3,
  setNumber: 1,
  matchFinished: false,
  localWonMatch: true,
};

// Caso 2: Empatas la partida, mejor de 3. Queda un set.
export const mockSetWonTied: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 1,
  opponentSetsWon: 1,
  setsToPlay: 3,
  setNumber: 2,
  matchFinished: false,
  localWonMatch: true,
};

// Caso 2b: Perdés un set intermedio, mejor de 3. Quedás 0–1. Partida sigue.
export const mockSetLostIntermediate: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 0,
  opponentSetsWon: 1,
  setsToPlay: 3,
  setNumber: 1,
  matchFinished: false,
  localWonMatch: false,
};

// Caso 3: Ganás el set decisivo, mejor de 3. Partida definida 2–1.
export const mockSetWonDecisive: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 2,
  opponentSetsWon: 1,
  setsToPlay: 3,
  setNumber: 3,
  matchFinished: true,
  localWonMatch: true,
};

// Caso 4: Un solo set (mejor de 1). Ganar el set = ganar la partida.
export const mockSetWonSingleSet: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 1,
  opponentSetsWon: 0,
  setsToPlay: 1,
  setNumber: 1,
  matchFinished: true,
  localWonMatch: true,
};

// Caso 5: Perdiste el set decisivo, mejor de 3. Partida perdida 1–2.
export const mockSetLostDecisive: SetWonDialogData = {
  playerName: 'Yo',
  opponentName: 'Hans',
  playerSetsWon: 1,
  opponentSetsWon: 2,
  setsToPlay: 3,
  setNumber: 3,
  matchFinished: true,
  localWonMatch: false,
};
