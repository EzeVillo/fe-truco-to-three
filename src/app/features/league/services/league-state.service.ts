import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  TournamentStateService,
  type TournamentEvent,
} from '../../tournament/services/tournament-state.service';
import type { LeagueState, LeagueWsEvent } from '../models/league.models';
import { LeaguesApiService } from './leagues-api.service';

/** Estado de una liga en pantalla. */
@Injectable()
export class LeagueStateService extends TournamentStateService<LeagueState, LeagueWsEvent> {
  private readonly api = inject(LeaguesApiService);
  protected readonly queue = '/user/queue/league';

  protected fetch(leagueId: string): Observable<LeagueState> {
    return this.api.getLeague(leagueId);
  }

  protected readEvent({ leagueId, eventType }: LeagueWsEvent): TournamentEvent {
    return { tournamentId: leagueId, cancelled: eventType === 'LEAGUE_CANCELLED' };
  }
}
