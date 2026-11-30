import { Component, booleanAttribute, computed, input, numberAttribute, output } from '@angular/core';

export interface CounterChange {
  previous: number;
  next: number;
}

/**
 * Signal inputs (17.1, developer preview) + output() (17.3, developer preview).
 *  - input.required<T>()  : must be bound by the parent (compile-time error otherwise)
 *  - input(default, { transform, alias })
 *  - inputs are READ-ONLY signals: read with start(), there is no .set()
 *  - output<T>() returns OutputEmitterRef<T> (emit/subscribe) - not an RxJS Subject
 */
@Component({
  selector: 'app-counter',
  standalone: true,
  template: `
    <div class="counter">
      <span class="label">{{ label() }}</span>
      <button class="dec" (click)="change(-1)" [disabled]="disabled()">-</button>
      <span class="value">{{ start() }}</span>
      <button class="inc" (click)="change(1)" [disabled]="disabled()">+</button>
      <small class="double"> double = {{ double() }}</small>
    </div>
  `,
})
export class CounterComponent {
  readonly start = input.required<number>();
  readonly step = input(1, { transform: numberAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly label = input('Counter', { alias: 'counterLabel' });

  readonly double = computed(() => this.start() * 2);

  readonly changed = output<CounterChange>();

  change(direction: 1 | -1) {
    const previous = this.start();
    this.changed.emit({ previous, next: previous + direction * this.step() });
  }
}
