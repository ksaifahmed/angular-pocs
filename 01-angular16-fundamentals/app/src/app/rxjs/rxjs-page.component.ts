import { AsyncPipe, JsonPipe, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ConfigService } from './config.service';
import { FlatteningDemoComponent } from './flattening-demo.component';
import { AsyncTickerComponent, LeakyTickerComponent, SafeTickerComponent, TrackedTicker } from './leak-demo.component';
import { SearchBoxComponent } from './search-box.component';

@Component({
  selector: 'app-rxjs-page',
  standalone: true,
  imports: [
    NgIf,
    AsyncPipe,
    JsonPipe,
    FlatteningDemoComponent,
    SearchBoxComponent,
    LeakyTickerComponent,
    SafeTickerComponent,
    AsyncTickerComponent,
  ],
  template: `
    <h2>5. RxJS essentials</h2>

    <section>
      <h3>switchMap vs mergeMap vs concatMap vs exhaustMap</h3>
      <app-flattening-demo></app-flattening-demo>
    </section>

    <section>
      <h3>debounceTime + distinctUntilChanged + switchMap search</h3>
      <app-search-box></app-search-box>
    </section>

    <section>
      <h3>Avoiding leaks</h3>
      <button type="button" class="toggle-tickers" (click)="showTickers = !showTickers">
        {{ showTickers ? 'Destroy' : 'Create' }} tickers
      </button>
      <p>Active interval subscriptions: <strong class="active">{{ ticker.active }}</strong></p>
      <div *ngIf="showTickers">
        <app-leaky-ticker></app-leaky-ticker> |
        <app-safe-ticker></app-safe-ticker> |
        <app-async-ticker></app-async-ticker>
      </div>
      <p>After destroying, the count drops by 2, not 3: the leaky one keeps running.</p>
    </section>

    <section>
      <h3>shareReplay</h3>
      <button type="button" class="load-config" (click)="loadConfig = true">Subscribe 3 times</button>
      <ng-container *ngIf="loadConfig">
        <p>shared #1: {{ config.config$ | async | json }}</p>
        <p>shared #2: {{ config.config$ | async | json }}</p>
        <p>shared #3: {{ config.config$ | async | json }}</p>
        <p>not shared #1: {{ config.configNoCache$ | async | json }}</p>
        <p>not shared #2: {{ config.configNoCache$ | async | json }}</p>
        <p>not shared #3: {{ config.configNoCache$ | async | json }}</p>
      </ng-container>
      <p class="fetch-counts">
        requests with shareReplay: {{ config.fetchCount }}, without: {{ config.fetchCountNoCache }}
      </p>
    </section>
  `,
})
export class RxjsPageComponent {
  readonly ticker = inject(TrackedTicker);
  readonly config = inject(ConfigService);
  showTickers = true;
  loadConfig = false;
}
