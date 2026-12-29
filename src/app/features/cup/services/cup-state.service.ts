import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  TournamentStateService,
  type TournamentEvent,
} from '../../tournament/services/tournament-state.service';
import type { CupState, CupWsEvent } from '../models/cup.models';
import { CupsApiService } from './cups-api.service';

/** Estado de una copa en pantalla. */
@Injectable()
export class CupStateService extends TournamentStateService<CupState, CupWsEvent> {
  private readonly api = inject(CupsApiService);
  protected readonly queue = '/user/queue/cup';

  protected fetch(cupId: string): Observable<CupState> {
    return this.api.getCup(cupId);
  }

  protected readEvent({ cupId, eventType }: CupWsEvent): TournamentEvent {
    return { tournamentId: cupId, cancelled: eventType === 'CUP_CANCELLED' };
  }
}
