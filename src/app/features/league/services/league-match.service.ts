import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { EMPTY, catchError } from 'rxjs';
import type { Subscription } from 'rxjs';
import { LEAGUE_STATUS } from '../../../core/models/enums';
import { PresenceCoordinatorService } from '../../../core/services/presence-coordinator.service';
import { LeaguesApiService } from './leagues-api.service';

/**
 * Dice si una partida pertenece a una liga. El estado de la partida no lo trae y
 * la presencia no alcanza: quien ya jugó todos sus cruces sigue figurando en la
 * liga y puede estar jugando otra cosa. Por eso se confirma contra las fechas.
 *
 * Mientras se confirma (o si falla el pedido) se asume que sí es de liga.
 */
@Injectable({ providedIn: 'root' })
export class LeagueMatchService {
  private readonly presence = inject(PresenceCoordinatorService).presence;
  private readonly api = inject(LeaguesApiService);

  /** matchId → leagueId. Se conserva al terminar la liga, cuando la presencia ya la soltó. */
  private readonly leagueByMatch = signal<Readonly<Record<string, string>>>({});
  private readonly checked = new Set<string>();
  private readonly subs = new Map<string, Subscription>();

  constructor() {
    effect(() => {
      const presence = this.presence();
      if (!presence) {
        return;
      }
      const matchId = presence.match?.id;
      const league = presence.league;
      if (matchId && league?.status === LEAGUE_STATUS.IN_PROGRESS) {
        untracked(() => this.check(matchId, league.id));
      }
    });
    inject(DestroyRef).onDestroy(() => this.subs.forEach((sub) => sub.unsubscribe()));
  }

  /**
   * Averigua si una partida ajena que se va a mirar es de la liga en curso. Las propias
   * se reconocen solas con la presencia; las ajenas hay que pedirlas.
   */
  track(matchId: string): void {
    const league = this.presence()?.league;
    if (league?.status === LEAGUE_STATUS.IN_PROGRESS) {
      this.check(matchId, league.id);
    }
  }

  /** Liga a la que pertenece la partida, o null si no es de liga. Lectura reactiva. */
  leagueIdOf(matchId: string | null): string | null {
    return matchId === null ? null : (this.leagueByMatch()[matchId] ?? null);
  }

  private check(matchId: string, leagueId: string): void {
    if (this.checked.has(matchId) || this.subs.has(matchId)) {
      return;
    }
    this.leagueByMatch.update((map) => ({ ...map, [matchId]: leagueId }));

    const sub = this.api
      .getLeague(leagueId)
      .pipe(catchError(() => EMPTY))
      .subscribe((league) => {
        this.checked.add(matchId);
        const belongs = league.matchdays.some((day) =>
          day.fixtures.some((fixture) => fixture.matchId === matchId),
        );
        if (!belongs) {
          this.leagueByMatch.update(({ [matchId]: _discarded, ...rest }) => rest);
        }
      });
    // Se limpia al terminar (también si falló) para poder reintentar con la próxima presencia.
    this.subs.set(matchId, sub);
    sub.add(() => this.subs.delete(matchId));
  }
}
