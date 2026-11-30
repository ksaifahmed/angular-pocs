import { Injectable } from '@angular/core';
import { Observable, defer, delay, of, shareReplay } from 'rxjs';

export interface AppConfig {
  theme: string;
  featureFlags: string[];
}

/**
 * shareReplay demo. `defer` lets us count how many times the "HTTP request" really runs.
 * - config$        : shareReplay({ bufferSize: 1, refCount: false }) -> one request, cached forever
 * - configNoCache$ : cold observable -> one request PER subscriber
 */
@Injectable({ providedIn: 'root' })
export class ConfigService {
  fetchCount = 0;
  fetchCountNoCache = 0;

  readonly config$: Observable<AppConfig> = defer(() => {
    this.fetchCount++;
    return of({ theme: 'dark', featureFlags: ['signals'] }).pipe(delay(300));
  }).pipe(shareReplay({ bufferSize: 1, refCount: false }));

  readonly configNoCache$: Observable<AppConfig> = defer(() => {
    this.fetchCountNoCache++;
    return of({ theme: 'dark', featureFlags: ['signals'] }).pipe(delay(300));
  });
}
