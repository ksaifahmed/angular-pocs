import { Component, ElementRef, computed, input, signal, viewChild, viewChildren } from '@angular/core';
import { CounterChange, CounterComponent } from './counter.component';
import { LegacyCounterComponent } from './legacy-counter.component';
import { PanelComponent } from './panel.component';
import { RatingComponent } from './rating.component';

/**
 * Parent that exercises input()/model()/output() and signal VIEW queries (17.2, developer preview):
 *  - viewChild('ref')               -> Signal<T | undefined>
 *  - viewChild.required(Type)       -> Signal<T>
 *  - viewChildren(Type)             -> Signal<readonly T[]>
 */
@Component({
  selector: 'app-signals-demo',
  standalone: true,
  imports: [CounterComponent, RatingComponent, PanelComponent, LegacyCounterComponent],
  templateUrl: './signals-demo.component.html',
})
export class SignalsDemoComponent {
  /** bound from the `?tab=` query param via withComponentInputBinding() - router + signal input */
  readonly tab = input<string>('inputs');

  readonly count = signal(3);
  readonly rating = signal(2);
  readonly log = signal<string[]>([]);
  readonly extraCounters = signal<number[]>([]);

  readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  readonly firstCounter = viewChild.required(CounterComponent);
  /**
   * Every CounterComponent DECLARED in this template - including the two projected into <app-panel>,
   * because they are declared here (for the panel they are content children).
   */
  readonly allCounters = viewChildren(CounterComponent);
  /**
   * Reads a NON-required input (label has a default) of every queried child.
   * PITFALL (hit while building this POC): reducing over c.start() - an input.required() - threw NG0950 because
   * the parent template binding is evaluated BEFORE children created by @for (embedded views) receive their inputs.
   */
  readonly counterLabels = computed(() => this.allCounters().map((c) => c.label()).join(', '));

  onChanged(change: CounterChange) {
    this.count.set(change.next);
    this.log.update((l) => [...l, `changed ${change.previous} -> ${change.next}`]);
  }

  addCounter() {
    this.extraCounters.update((l) => [...l, l.length + 10]);
  }

  focusName() {
    this.nameInput()?.nativeElement.focus();
  }
}
