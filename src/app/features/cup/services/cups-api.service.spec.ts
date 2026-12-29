import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { PublicCupsPage } from '../models/cup.models';
import { CupsApiService } from './cups-api.service';

const BASE = `${environment.apiUrl}/cups`;

describe('CupsApiService', () => {
  let service: CupsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CupsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea una copa', () => {
    const body = { numberOfPlayers: 4, setsToPlay: 3, visibility: 'PUBLIC' } as const;
    service.createCup(body).subscribe();
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
  });

  it('lista las públicas sacando código y cursor de los enlaces', () => {
    let page: PublicCupsPage | undefined;
    service.listPublicCups('cur 1').subscribe((res) => (page = res));

    const req = http.expectOne((r) => r.url === `${BASE}/public`);
    expect(req.request.params.get('after')).toBe('cur 1');
    const item = {
      cupId: 'c1',
      host: 'ana',
      setsToPlay: 3,
      totalSlots: 4,
      occupiedSlots: 2,
      status: 'WAITING_FOR_PLAYERS',
    };
    req.flush({
      items: [{ ...item, _links: { join: { href: '/api/join/COPA1234' } } }, { ...item }],
      _links: { next: { href: '/api/cups/public?limit=20&after=cur%202' } },
    });

    expect(page).toEqual({
      items: [
        { ...item, joinCode: 'COPA1234' },
        { ...item, joinCode: null },
      ],
      nextCursor: 'cur 2',
    });
  });

  it('consulta, empieza y deja una copa', () => {
    service.getCup('c1').subscribe();
    service.startCup('c1').subscribe();
    service.leaveCup('c1').subscribe();

    expect(http.expectOne(`${BASE}/c1`).request.method).toBe('GET');
    expect(http.expectOne(`${BASE}/c1/start`).request.method).toBe('POST');
    expect(http.expectOne(`${BASE}/c1/leave`).request.method).toBe('POST');
  });
});
