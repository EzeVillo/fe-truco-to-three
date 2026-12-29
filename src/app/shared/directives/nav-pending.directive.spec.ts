import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterLink, RouterOutlet, provideRouter } from '@angular/router';
import { NavPendingDirective } from './nav-pending.directive';
import { NavigationLockService } from '../../core/services/navigation-lock.service';

@Component({
  selector: 'app-test-origin',
  standalone: true,
  imports: [RouterLink, NavPendingDirective],
  template: '<a routerLink="/destino" appNavPending>Ir</a>',
})
class OriginComponent {}

@Component({ selector: 'app-test-target', standalone: true, template: 'Destino' })
class TargetComponent {}

@Component({
  selector: 'app-test-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class RootComponent {}

describe('NavPendingDirective', () => {
  it('libera el bloqueo al llegar aunque el link ya se haya destruido', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'origen', component: OriginComponent },
          { path: 'destino', component: TargetComponent },
        ]),
      ],
    });
    const lock = TestBed.inject(NavigationLockService);
    const fixture = TestBed.createComponent(RootComponent);
    const el = fixture.nativeElement as HTMLElement;
    await TestBed.inject(Router).navigateByUrl('/origen');
    fixture.detectChanges();

    el.querySelector('a')!.click();
    expect(lock.locked()).toBe(true);

    await fixture.whenStable();
    expect(el.textContent).toContain('Destino');
    expect(lock.locked()).toBe(false);
  });
});
