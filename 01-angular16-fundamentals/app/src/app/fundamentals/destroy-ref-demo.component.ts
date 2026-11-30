import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

/**
 * v16: DestroyRef + takeUntilDestroyed replace the classic
 * `private destroy$ = new Subject<void>()` + ngOnDestroy boilerplate.
 */
@Component({
  selector: 'app-destroy-ref-demo',
  standalone: true,
  template: `<p>Ticks since created: <span class="ticks">{{ ticks }}</span></p>`,
})
export class DestroyRefDemoComponent {
  ticks = 0;
  cleanedUp = false;

  constructor() {
    // Called in an injection context (constructor) -> no DestroyRef argument needed.
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ticks++);

    // DestroyRef can also register arbitrary cleanup callbacks.
    inject(DestroyRef).onDestroy(() => (this.cleanedUp = true));
  }
}
