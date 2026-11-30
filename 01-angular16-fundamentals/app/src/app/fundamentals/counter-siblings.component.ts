import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { CounterService } from './counter.service';

/** Sibling A: only writes to the shared service. */
@Component({
  selector: 'app-counter-buttons',
  standalone: true,
  template: `
    <button type="button" class="svc-inc" (click)="counter.increment()">Service +1</button>
    <button type="button" class="svc-reset" (click)="counter.reset()">Reset</button>
  `,
})
export class CounterButtonsComponent {
  readonly counter = inject(CounterService);
}

/** Sibling B: only reads from the shared service (async pipe = auto-unsubscribe). */
@Component({
  selector: 'app-counter-display',
  standalone: true,
  imports: [AsyncPipe],
  template: `<span class="svc-value">Shared count: {{ counter.count$ | async }}</span>`,
})
export class CounterDisplayComponent {
  readonly counter = inject(CounterService);
}
