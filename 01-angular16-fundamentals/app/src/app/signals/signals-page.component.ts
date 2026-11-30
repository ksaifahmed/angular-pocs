import { NgFor } from '@angular/common';
import { Component, computed, effect, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { fakeFrameworkSearch } from './fake-search';

/**
 * Signals are a developer preview in Angular 16.
 * signal()   -> writable reactive value
 * computed() -> derived, lazily evaluated and memoized
 * effect()   -> side effect that re-runs when the signals it read change
 * toSignal / toObservable -> bridge to RxJS (@angular/core/rxjs-interop)
 */
@Component({
  selector: 'app-signals-page',
  standalone: true,
  imports: [NgFor],
  template: `
    <h2>2. Signals (developer preview in v16)</h2>

    <section>
      <h3>signal + computed</h3>
      <p>
        count = <span class="count">{{ count() }}</span>,
        double = <span class="double">{{ double() }}</span>,
        parity = <span class="parity">{{ parity() }}</span>
      </p>
      <button type="button" class="inc" (click)="increment()">+1 (update)</button>
      <button type="button" class="reset" (click)="count.set(0)">reset (set)</button>
    </section>

    <section>
      <h3>Signal holding an array (immutable update)</h3>
      <input #todo placeholder="todo" />
      <button type="button" class="add-todo" (click)="addTodo(todo.value); todo.value = ''">Add</button>
      <p class="todo-summary">{{ todoSummary() }}</p>
      <ul><li *ngFor="let t of todos()">{{ t }}</li></ul>
    </section>

    <section>
      <h3>effect</h3>
      <p>The effect below logs each time <code>count</code> changes (runs during change detection in v16).</p>
      <ol class="log effect-log"><li *ngFor="let e of effectLog">{{ e }}</li></ol>
    </section>

    <section>
      <h3>toObservable -> RxJS -> toSignal</h3>
      <input class="query" placeholder="search frameworks" [value]="query()" (input)="onQuery($event)" />
      <p>Results for "{{ query() }}": <span class="results">{{ results().join(', ') || '(none)' }}</span></p>
    </section>
  `,
})
export class SignalsPageComponent {
  readonly count = signal(0);
  readonly double = computed(() => this.count() * 2);
  readonly parity = computed(() => (this.count() % 2 === 0 ? 'even' : 'odd'));

  readonly todos = signal<string[]>([]);
  readonly todoSummary = computed(() => `${this.todos().length} todo(s)`);

  readonly effectLog: string[] = [];

  readonly query = signal('');
  /** signal -> observable (debounced, switchMap'd) -> signal again */
  readonly results = toSignal(
    toObservable(this.query).pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((q) => fakeFrameworkSearch(q))
    ),
    { initialValue: [] as string[] }
  );

  constructor() {
    // effect() must be created in an injection context; it is destroyed with the component.
    effect(() => {
      this.effectLog.push(`effect saw count = ${this.count()}`);
    });
  }

  increment(): void {
    this.count.update((c) => c + 1);
  }

  addTodo(text: string): void {
    const t = text.trim();
    if (!t) return;
    // Produce a NEW array. (In v16 returning the same array would still notify, because the default
    // equality treats objects as always changed, but immutable updates keep working with custom `equal`
    // functions, OnPush inputs and later Angular versions that compare with Object.is.)
    this.todos.update((list) => [...list, t]);
  }

  onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}
