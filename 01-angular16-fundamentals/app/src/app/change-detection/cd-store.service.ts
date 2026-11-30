import { Injectable, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/**
 * Holds the same counter in three "shapes" so we can see which ones an
 * OnPush component notices when they change from the outside.
 */
@Injectable({ providedIn: 'root' })
export class CdStore {
  /** Plain field: OnPush components will NOT notice changes. */
  plainCount = 0;
  /** Observable + async pipe: async pipe calls markForCheck -> OnPush updates. */
  readonly count$ = new BehaviorSubject<number>(0);
  /** Signal read in template: marks the consuming OnPush view dirty (v16). */
  readonly countSignal = signal(0);

  incrementPlain(): void {
    this.plainCount++;
  }

  incrementObservable(): void {
    this.count$.next(this.count$.value + 1);
  }

  incrementSignal(): void {
    this.countSignal.update((c) => c + 1);
  }

  reset(): void {
    this.plainCount = 0;
    this.count$.next(0);
    this.countSignal.set(0);
  }
}
