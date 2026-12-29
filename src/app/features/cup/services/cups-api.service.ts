import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { cursorFromHref, joinCodeFromHref } from '../../../shared/public-lobby/hal-links';
import type {
  CreateCupRequest,
  CreateCupResponse,
  CupState,
  PublicCupLobbyItem,
  PublicCupsPage,
} from '../models/cup.models';

/** Shape crudo de un item de GET /api/cups/public, con `_links` HAL. */
type RawPublicCupItem = Omit<PublicCupLobbyItem, 'joinCode'> & {
  _links?: { join?: { href?: string } };
};

interface RawPublicCupsResponse {
  items: RawPublicCupItem[];
  _links?: { next?: { href?: string } };
}

/**
 * REST de copas. Contrato: docs/contratos/04-copas.md.
 * Unirse va por el endpoint común de códigos (`MatchesApiService.joinByCode`).
 */
@Injectable({ providedIn: 'root' })
export class CupsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/cups`;

  createCup(req: CreateCupRequest): Observable<CreateCupResponse> {
    return this.http.post<CreateCupResponse>(this.baseUrl, req);
  }

  listPublicCups(after?: string | null): Observable<PublicCupsPage> {
    let params = new HttpParams();
    if (after) {
      params = params.set('after', after);
    }
    return this.http.get<RawPublicCupsResponse>(`${this.baseUrl}/public`, { params }).pipe(
      map((res) => ({
        items: res.items.map(
          (raw): PublicCupLobbyItem => ({
            cupId: raw.cupId,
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
  getCup(cupId: string): Observable<CupState> {
    return this.http.get<CupState>(`${this.baseUrl}/${cupId}`);
  }

  /** Sólo el creador, con el cupo completo. 204. */
  startCup(cupId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${cupId}/start`, {});
  }

  /** Sólo antes de empezar. Si sale el creador, la copa se cancela. 204. */
  leaveCup(cupId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${cupId}/leave`, {});
  }
}
