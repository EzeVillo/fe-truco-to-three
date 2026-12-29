import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { cursorFromHref, joinCodeFromHref } from '../../../shared/public-lobby/hal-links';
import type {
  CreateLeagueRequest,
  CreateLeagueResponse,
  LeagueState,
  PublicLeagueLobbyItem,
  PublicLeaguesPage,
} from '../models/league.models';

/** Shape crudo de un item de GET /api/leagues/public, con `_links` HAL. */
type RawPublicLeagueItem = Omit<PublicLeagueLobbyItem, 'joinCode'> & {
  _links?: { join?: { href?: string } };
};

interface RawPublicLeaguesResponse {
  items: RawPublicLeagueItem[];
  _links?: { next?: { href?: string } };
}

/**
 * REST de ligas. Contrato: docs/contratos/03-leagues.md.
 * Unirse va por el endpoint común de códigos (`MatchesApiService.joinByCode`).
 */
@Injectable({ providedIn: 'root' })
export class LeaguesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/leagues`;

  createLeague(req: CreateLeagueRequest): Observable<CreateLeagueResponse> {
    return this.http.post<CreateLeagueResponse>(this.baseUrl, req);
  }

  listPublicLeagues(after?: string | null): Observable<PublicLeaguesPage> {
    let params = new HttpParams();
    if (after) {
      params = params.set('after', after);
    }
    return this.http.get<RawPublicLeaguesResponse>(`${this.baseUrl}/public`, { params }).pipe(
      map((res) => ({
        items: res.items.map(
          (raw): PublicLeagueLobbyItem => ({
            leagueId: raw.leagueId,
            host: raw.host,
            setsToPlay: raw.setsToPlay,
            totalSlots: raw.totalSlots,
            occupiedSlots: raw.occupiedSlots,
            status: raw.status,
            joinCode: joinCodeFromHref(raw._links?.join?.href),
          }),
        ),
        nextCursor: cursorFromHref(res._links?.next?.href),
      })),
    );
  }

  /** Estado completo. 404 si no existe, 422 si el jugador no participa. */
  getLeague(leagueId: string): Observable<LeagueState> {
    return this.http.get<LeagueState>(`${this.baseUrl}/${leagueId}`);
  }

  /** Sólo el creador, con el cupo completo. 204. */
  startLeague(leagueId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${leagueId}/start`, {});
  }

  /** Sólo antes de empezar. Si sale el creador, la liga se cancela. 204. */
  leaveLeague(leagueId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${leagueId}/leave`, {});
  }
}
