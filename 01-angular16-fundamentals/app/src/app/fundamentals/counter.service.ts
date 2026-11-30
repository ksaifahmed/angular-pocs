import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/**
 * Shared-service communication: unrelated (sibling) components talk through a
 * singleton service that exposes state as an Observable.
 */
@Injectable({ providedIn: 'root' })
export class CounterService {
  private readonly countSubject = new BehaviorSubject<number>(0);
  /** Read-only stream for consumers; only the service can push values. */
  readonly count$ = this.countSubject.asObservable();

  get value(): number {
    return this.countSubject.value;
  }

  increment(by = 1): void {
    this.countSubject.next(this.countSubject.value + by);
  }

  reset(): void {
    this.countSubject.next(0);
  }
}
