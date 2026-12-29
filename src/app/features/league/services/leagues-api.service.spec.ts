import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { PublicLeaguesPage } from '../models/league.models';
import { LeaguesApiService } from './leagues-api.service';

const BASE = `${environment.apiUrl}/leagues`;

describe('LeaguesApiService', () => {
  let service: LeaguesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LeaguesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea una liga', () => {
    const body = { numberOfPlayers: 4, setsToPlay: 3, visibility: 'PUBLIC' } as const;
    service.createLeague(body).subscribe();
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
  });

  it('lista las públicas sacando código y cursor de los enlaces', () => {
    let page: PublicLeaguesPage | undefined;
    service.listPublicLeagues('cur 1').subscribe((res) => (page = res));

    const req = http.expectOne((r) => r.url === `${BASE}/public`);
    expect(req.request.params.get('after')).toBe('cur 1');
    const item = {
      leagueId: 'l1',
      host: 'ana',
      setsToPlay: 3,
      totalSlots: 4,
      occupiedSlots: 2,
      status: 'WAITING_FOR_PLAYERS',
    };
    req.flush({
      items: [{ ...item, _links: { join: { href: '/api/join/LIGA1234' } } }, { ...item }],
      _links: { next: { href: '/api/leagues/public?limit=20&after=cur%202' } },
    });

    expect(page).toEqual({
      items: [
        { ...item, joinCode: 'LIGA1234' },
        { ...item, joinCode: null },
      ],
      nextCursor: 'cur 2',
    });
  });

  it('consulta, empieza y deja una liga', () => {
    service.getLeague('l1').subscribe();
    service.startLeague('l1').subscribe();
    service.leaveLeague('l1').subscribe();

    expect(http.expectOne(`${BASE}/l1`).request.method).toBe('GET');
    expect(http.expectOne(`${BASE}/l1/start`).request.method).toBe('POST');
    expect(http.expectOne(`${BASE}/l1/leave`).request.method).toBe('POST');
  });
});
