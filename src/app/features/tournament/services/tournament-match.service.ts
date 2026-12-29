import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { catchError, forkJoin, map, of } from 'rxjs';
import type { Observable, Subscription } from 'rxjs';
import { TOURNAMENT_STATUS } from '../../../core/models/enums';
import type { UserPresenceResponse } from '../../../core/models/presence.models';
import { PresenceCoordinatorService } from '../../../core/services/presence-coordinator.service';
import { CupsApiService } from '../../cup/services/cups-api.service';
import { LeaguesApiService } from '../../league/services/leagues-api.service';
import type { TournamentRef } from '../utils/tournament';

/**
 * Dice si una partida pertenece a una liga o copa. El estado de la partida no lo trae y
 * la presencia no alcanza: quien ya jugó todos sus cruces (o quedó afuera) sigue figurando
 * en el torneo y puede estar jugando otra cosa. Por eso se confirma contra los cruces.
 *
 * Mientras se confirma (o si falla el pedido) se asume que sí es del torneo.
 */
@Injectable({ providedIn: 'root' })
export class TournamentMatchService {
  private readonly presence = inject(PresenceCoordinatorService).presence;
  private readonly leagues = inject(LeaguesApiService);
  private readonly cups = inject(CupsApiService);

  /** matchId → torneo. Se conserva al terminar, cuando la presencia ya lo soltó. */
  private readonly byMatch = signal<Readonly<Record<string, TournamentRef>>>({});
  private readonly checked = new Set<string>();
  private readonly subs = new Map<string, Subscription>();

  constructor() {
    effect(() => {
      const presence = this.presence();
      const matchId = presence?.match?.id;
      if (matchId) {
        untracked(() => this.check(matchId, inProgress(presence)));
      }
    });
    inject(DestroyRef).onDestroy(() => this.subs.forEach((sub) => sub.unsubscribe()));
  }

  /**
   * Averigua si una partida ajena que se va a mirar es del torneo en curso. Las propias
   * se reconocen solas con la presencia; las ajenas hay que pedirlas.
   */
  track(matchId: string): void {
    this.check(matchId, inProgress(this.presence()));
  }

  /** Torneo al que pertenece la partida, o null si es una partida suelta. Lectura reactiva. */
  tournamentOf(matchId: string | null): TournamentRef | null {
    return matchId === null ? null : (this.byMatch()[matchId] ?? null);
  }

  private check(matchId: string, candidates: TournamentRef[]): void {
    if (candidates.length === 0 || this.checked.has(matchId) || this.subs.has(matchId)) {
      return;
    }
    this.assign(matchId, candidates[0]);

    const sub = forkJoin(
      candidates.map((candidate) =>
        this.matchIdsOf(candidate).pipe(
          map((ids) => ids.includes(matchId)),
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((results) => {
      const owner = candidates[results.indexOf(true)];
      if (owner) {
        this.checked.add(matchId);
        this.assign(matchId, owner);
      } else if (!results.includes(null)) {
        this.checked.add(matchId);
        this.byMatch.update(({ [matchId]: _discarded, ...rest }) => rest);
      }
    });
    // Se limpia al terminar (también si falló) para poder reintentar con la próxima presencia.
    this.subs.set(matchId, sub);
    sub.add(() => this.subs.delete(matchId));
  }

  private assign(matchId: string, tournament: TournamentRef): void {
    this.byMatch.update((byMatch) => ({ ...byMatch, [matchId]: tournament }));
  }

  private matchIdsOf({ type, id }: TournamentRef): Observable<(string | null)[]> {
    return type === 'LEAGUE'
      ? this.leagues
          .getLeague(id)
          .pipe(
            map((league) => league.matchdays.flatMap((day) => day.fixtures.map((f) => f.matchId))),
          )
      : this.cups
          .getCup(id)
          .pipe(map((cup) => cup.rounds.flatMap((round) => round.bouts.map((b) => b.matchId))));
  }
}

/** Torneos en juego del jugador: pueden ser dos si ya quedó afuera de uno. */
function inProgress(presence: UserPresenceResponse | null): TournamentRef[] {
  const refs: TournamentRef[] = [];
  if (presence?.league?.status === TOURNAMENT_STATUS.IN_PROGRESS) {
    refs.push({ type: 'LEAGUE', id: presence.league.id });
  }
  if (presence?.cup?.status === TOURNAMENT_STATUS.IN_PROGRESS) {
    refs.push({ type: 'CUP', id: presence.cup.id });
  }
  return refs;
}
