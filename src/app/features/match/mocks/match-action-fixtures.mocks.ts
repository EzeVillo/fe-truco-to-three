import type { MatchState } from '../../../core/models/match.models';
import {
  mockActionsCommon,
  mockActionsCallOnly,
  mockActionsEmpty,
  mockActionsOnlyFold,
  mockActionsRespondEnvido,
} from './available-actions.mocks';

// Fixture base reutilizado para todos los estados de acciones.
const BASE_MATCH: MatchState = {
  matchId: 'mock-match-actions-001',
  status: 'IN_PROGRESS',
  viewerSeat: 'PLAYER_ONE',
  playerOneUsername: 'juancho',
  playerTwoUsername: 'martina',
  setsToPlay: 3,
  scorePlayerOne: 1,
  scorePlayerTwo: 0,
  setsWonPlayerOne: 0,
  setsWonPlayerTwo: 0,
  matchWinner: null,
  currentRound: {
    status: 'IN_PROGRESS',
    currentTurn: 'juancho',
    myCards: [
      { suit: 'ESPADA', number: 1 },
      { suit: 'BASTO', number: 7 },
      { suit: 'ORO', number: 5 },
    ],
    roundStatus: 'PLAYING',
    currentTrucoCall: null,
    currentEnvidoCall: null,
    winner: null,
    availableActions: [],
    playedHands: [],
    currentHand: {
      cardPlayerOne: null,
      cardPlayerTwo: null,
      mano: 'juancho',
    },
    actionDeadline: null,
    turnDurationMillis: null,
    actionDeadlineSeat: null,
  },
  lobby: null,
};

// 1. Acciones comunes disponibles (todas habilitadas)
export const mockMatchActionsCommon: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    availableActions: mockActionsCommon,
  },
};

// 2. Solo cantos disponibles (mismo set, simula contexto distinto)
export const mockMatchActionsCallOnly: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    availableActions: mockActionsCallOnly,
  },
};

// 3. Sin acciones disponibles (esperando al rival)
export const mockMatchActionsEmpty: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    currentTurn: 'martina',
    availableActions: mockActionsEmpty,
  },
};

// 4. Botón Truco muestra "Retruco"
export const mockMatchActionsRetruco: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    currentTrucoCall: 'RETRUCO',
    availableActions: mockActionsCommon,
  },
};

// 5. Botón Truco muestra "Vale 4"
export const mockMatchActionsValeCuatro: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    currentTrucoCall: 'VALE_CUATRO',
    availableActions: mockActionsCommon,
  },
};

// 6. Solo mazo habilitado
export const mockMatchActionsOnlyFold: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    availableActions: mockActionsOnlyFold,
  },
};

// 7. Modo respuesta de envido (rival cantó envido)
export const mockMatchActionsRespondEnvido: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    roundStatus: 'ENVIDO_IN_PROGRESS',
    availableActions: mockActionsRespondEnvido,
  },
};

// 8. Modo respuesta de truco (rival cantó truco)
export const mockMatchActionsRespondTruco: MatchState = {
  ...BASE_MATCH,
  currentRound: {
    ...BASE_MATCH.currentRound!,
    roundStatus: 'TRUCO_IN_PROGRESS',
    currentTrucoCall: 'TRUCO',
    availableActions: [{ type: 'RESPOND_TRUCO' }],
  },
};
