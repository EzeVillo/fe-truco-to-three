import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { CurrentTournamentLinkComponent } from '../../../tournament/components/current-tournament-link/current-tournament-link.component';
import { NavPendingDirective } from '../../../../shared/directives/nav-pending.directive';

@Component({
  selector: 'app-lobby-page',
  standalone: true,
  imports: [CurrentTournamentLinkComponent, NavPendingDirective, RouterLink],
  templateUrl: './lobby-page.component.html',
  styleUrl: './lobby-page.component.scss',
})
export class LobbyPageComponent {
  private readonly router = inject(Router);

  constructor() {
    inject(Title).setTitle('Lobby — Truco a 3');
  }

  goToBots(): void {
    void this.router.navigateByUrl('/lobby/vs-bots');
  }

  goToBotsDuel(): void {
    void this.router.navigateByUrl('/lobby/bots-duel');
  }

  goToCampaign(): void {
    void this.router.navigateByUrl('/lobby/campaign');
  }

  goToQuickMatch(): void {
    void this.router.navigateByUrl('/lobby/quick-match');
  }

  goToOnline(): void {
    void this.router.navigateByUrl('/lobby/online');
  }

  goToLeagues(): void {
    void this.router.navigateByUrl('/lobby/leagues');
  }

  goToCups(): void {
    void this.router.navigateByUrl('/lobby/cups');
  }

  goToScorer(): void {
    void this.router.navigateByUrl('/anotador');
  }
}
