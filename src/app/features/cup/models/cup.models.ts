// Modelos de copa. Fuente del contrato: docs/contratos/04-copas.md

import type { BoutStatus, TournamentStatus, Visibility } from '../../../core/models/enums';

export const MIN_CUP_PLAYERS = 4;
export const MAX_CUP_PLAYERS = 8;
export const DEFAULT_CUP_PLAYERS = 4;

// ---------- POST /api/cups ----------

export interface CreateCupRequest {
  /** Entre 4 y 8. */
  numberOfPlayers: number;
  /** Sets totales de cada partida (mejor de N). */
  setsToPlay: 1 | 3 | 5;
  visibility: Visibility;
}

export interface CreateCupResponse {
  cupId: string;
  joinCode: string;
  visibility: Visibility;
}

// ---------- GET /api/cups/{cupId} ----------

export interface CupParticipant {
  player: string;
  creator: boolean;
}

export interface CupBout {
  boutId: string;
  roundNumber: number;
  /** Lugar en la ronda, desde 0. El ganador va al cruce `floor(n / 2)` de la siguiente. */
  bracketPosition: number;
  /** null hasta que se define quién llega. */
  playerOne: string | null;
  playerTwo: string | null;
  /** null hasta que se activa el cruce y en los que se resolvieron sin jugar. */
  matchId: string | null;
  winner: string | null;
  status: BoutStatus;
}

export interface CupRound {
  roundNumber: number;
  /** «Final», «Semifinal» o «Cuartos de final». */
  roundName: string;
  bouts: CupBout[];
}

export interface CupState {
  cupId: string;
  status: TournamentStatus;
  host: string;
  totalSlots: number;
  occupiedSlots: number;
  /** true sólo para el creador, con el cupo completo. */
  canStart: boolean;
  participants: CupParticipant[];
  /** Vacío hasta que empieza: los cruces se sortean en ese momento. */
  rounds: CupRound[];
  champion: string | null;
  visibility: Visibility;
  joinCode: string;
  /** epochMillis en que la sala se cancela por inactividad; null fuera de la espera. */
  lobbyTimeoutDeadline: number | null;
}

// ---------- GET /api/cups/public ----------

export interface PublicCupLobbyItem {
  cupId: string;
  host: string;
  setsToPlay: 1 | 3 | 5;
  totalSlots: number;
  occupiedSlots: number;
  status: TournamentStatus;
  /** Se deriva de `_links.join.href` en REST; en los eventos WS viene directo. */
  joinCode: string | null;
}

export interface PublicCupsPage {
  items: PublicCupLobbyItem[];
  nextCursor: string | null;
}

// ---------- Eventos WebSocket ----------

export type PublicCupLobbyEvent =
  | {
      eventType: 'PUBLIC_CUP_LOBBY_UPSERT';
      timestamp: number;
      payload: { lobby: PublicCupLobbyItem };
    }
  | { eventType: 'PUBLIC_CUP_LOBBY_REMOVED'; timestamp: number; payload: { id: string } };

export type CupEventType =
  | 'CUP_PLAYER_JOINED'
  | 'CUP_PLAYER_LEFT'
  | 'CUP_CANCELLED'
  | 'CUP_STARTED'
  | 'CUP_BOUT_ACTIVATED'
  | 'CUP_MATCH_ACTIVATED'
  | 'CUP_ADVANCED'
  | 'CUP_PLAYER_FORFEITED'
  | 'CUP_FINISHED';

/** Evento de `/user/queue/cup`. El front sólo mira de qué copa es y vuelve a pedir el estado. */
export interface CupWsEvent {
  cupId: string;
  eventType: CupEventType;
  timestamp: number;
  payload: Record<string, unknown>;
}
