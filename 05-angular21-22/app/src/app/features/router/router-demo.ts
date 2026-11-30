import { Location } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { isActive, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-user-detail',
  template: `<p id="user-detail">User detail for id <b>{{ id() }}</b></p>`,
})
export class UserDetail {
  /** Bound from the :id route param via withComponentInputBinding(). */
  readonly id = input<string>();
}

@Component({
  selector: 'app-router-demo',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './router-demo.html',
})
export class RouterDemo {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** v21.1+: standalone isActive() returns a Signal<boolean> (default: paths 'subset'). */
  readonly anyUserActive = isActive('/router/users', this.router);
  readonly user1Active = isActive('/router/users/1', this.router, { paths: 'exact' });

  private readonly navEnd = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd)));
  /** What the router thinks the URL is vs what the address bar shows. */
  readonly routerUrl = computed(() => (this.navEnd(), this.router.url));
  readonly browserPath = computed(() => (this.navEnd(), this.location.path()));
  readonly maskedUrl = signal('/router/me');
}
