// Modelos de liga. Fuente del contrato: docs/contratos/03-leagues.md

import type { FixtureStatus, TournamentStatus, Visibility } from '../../../core/models/enums';

export const MIN_LEAGUE_PLAYERS = 3;
export const MAX_LEAGUE_PLAYERS = 8;
export const DEFAULT_LEAGUE_PLAYERS = 4;

// ---------- POST /api/leagues ----------

export interface CreateLeagueRequest {
  /** Entre 3 y 8. */
  numberOfPlayers: number;
  /** Sets totales de cada partida (mejor de N). */
  setsToPlay: 1 | 3 | 5;
  visibility: Visibility;
}

export interface CreateLeagueResponse {
  leagueId: string;
  joinCode: string;
  visibility: Visibility;
}

// ---------- GET /api/leagues/{leagueId} ----------

export interface LeagueParticipant {
  player: string;
  creator: boolean;
}

export interface LeagueStanding {
  player: string;
  wins: number;
}

export interface LeagueFixture {
  fixtureId: string;
  matchdayNumber: number;
  playerOne: string;
  /** null cuando el jugador queda libre. */
  playerTwo: string | null;
  /** null hasta que se activa el cruce. */
  matchId: string | null;
  winner: string | null;
  status: FixtureStatus;
}

export interface LeagueMatchday {
  matchdayNumber: number;
  fixtures: LeagueFixture[];
}

export interface LeagueState {
  leagueId: string;
  status: TournamentStatus;
  host: string;
  totalSlots: number;
  occupiedSlots: number;
  /** true sólo para el creador, con el cupo completo. */
  canStart: boolean;
  participants: LeagueParticipant[];
  standings: LeagueStanding[];
  /** Líderes mientras se juega; campeones (puede haber empate) al terminar. */
  winners: string[];
  matchdays: LeagueMatchday[];
  visibility: Visibility;
  joinCode: string;
  /** epochMillis en que la sala se cancela por inactividad; null fuera de la espera. */
  lobbyTimeoutDeadline: number | null;
}

// ---------- GET /api/leagues/public ----------

export interface PublicLeagueLobbyItem {
  leagueId: string;
  host: string;
  setsToPlay: 1 | 3 | 5;
  totalSlots: number;
  occupiedSlots: number;
  status: TournamentStatus;
  /** Se deriva de `_links.join.href` en REST; en los eventos WS viene directo. */
  joinCode: string | null;
}

export interface PublicLeaguesPage {
  items: PublicLeagueLobbyItem[];
  nextCursor: string | null;
}

// ---------- Eventos WebSocket ----------

export type PublicLeagueLobbyEvent =
  | {
      eventType: 'PUBLIC_LEAGUE_LOBBY_UPSERT';
      timestamp: number;
      payload: { lobby: PublicLeagueLobbyItem };
    }
  | { eventType: 'PUBLIC_LEAGUE_LOBBY_REMOVED'; timestamp: number; payload: { id: string } };

export type LeagueEventType =
  | 'LEAGUE_PLAYER_JOINED'
  | 'LEAGUE_PLAYER_LEFT'
  | 'LEAGUE_CANCELLED'
  | 'LEAGUE_STARTED'
  | 'LEAGUE_FIXTURE_ACTIVATED'
  | 'LEAGUE_MATCH_ACTIVATED'
  | 'LEAGUE_ADVANCED'
  | 'LEAGUE_PLAYER_FORFEITED'
  | 'LEAGUE_FINISHED';

/** Evento de `/user/queue/league`. El front sólo mira de qué liga es y vuelve a pedir el estado. */
export interface LeagueWsEvent {
  leagueId: string;
  eventType: LeagueEventType;
  timestamp: number;
  payload: Record<string, unknown>;
}
