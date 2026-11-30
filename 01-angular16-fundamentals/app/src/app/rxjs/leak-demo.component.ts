import { AsyncPipe } from '@angular/common';
import { Component, Injectable, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription } from 'rxjs';

/** An interval that tracks how many subscriptions are currently alive. */
@Injectable({ providedIn: 'root' })
export class TrackedTicker {
  active = 0;

  ticks(periodMs = 1000): Observable<number> {
    return new Observable<number>((subscriber) => {
      this.active++;
      let n = 0;
      const id = setInterval(() => subscriber.next(++n), periodMs);
      return () => {
        clearInterval(id);
        this.active--;
      };
    });
  }
}

/** BAD: subscribes manually and never unsubscribes -> keeps running after destroy. */
@Component({
  selector: 'app-leaky-ticker',
  standalone: true,
  template: `<span>leaky: {{ value }}</span>`,
})
export class LeakyTickerComponent implements OnInit {
  value = 0;
  /** kept only so tests can clean the leak up afterwards */
  subscription?: Subscription;
  private readonly ticker = inject(TrackedTicker);

  ngOnInit(): void {
    this.subscription = this.ticker.ticks().subscribe((v) => (this.value = v));
  }
}

/** GOOD: takeUntilDestroyed completes the stream when the component is destroyed. */
@Component({
  selector: 'app-safe-ticker',
  standalone: true,
  template: `<span>takeUntilDestroyed: {{ value }}</span>`,
})
export class SafeTickerComponent {
  value = 0;

  constructor() {
    inject(TrackedTicker)
      .ticks()
      .pipe(takeUntilDestroyed())
      .subscribe((v) => (this.value = v));
  }
}

/** GOOD: async pipe subscribes and unsubscribes with the view. */
@Component({
  selector: 'app-async-ticker',
  standalone: true,
  imports: [AsyncPipe],
  template: `<span>async pipe: {{ ticks$ | async }}</span>`,
})
export class AsyncTickerComponent {
  readonly ticks$ = inject(TrackedTicker).ticks();
}
