import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  Injectable,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, map, scan } from 'rxjs';

/** Tiny persistence service so tests can observe what the effect "saved". */
@Injectable({ providedIn: 'root' })
export class DraftStore {
  readonly saved: string[] = [];
  save(value: string) {
    this.saved.push(value);
  }
}

/**
 * effect():
 * - v19: component effects run during change detection (before the component's view is checked),
 *   root effects run as a microtask-like step before CD. Signal writes inside effects are allowed
 *   by default (allowSignalWrites deprecated, no-op).
 * - v20: effect(), toSignal(), toObservable() etc. promoted to stable. TestBed.tick() replaces
 *   TestBed.flushEffects().
 * afterRenderEffect() (v19): effect that runs after rendering, in phases (earlyRead/write/mixedReadWrite/read).
 */
@Component({
  selector: 'app-effects-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>effect(), afterRenderEffect(), toSignal()</h2>

      <div class="card">
        <input #draftInput placeholder="type a draft" [value]="draft()" (input)="draft.set(draftInput.value)" />
        <p>effect writes a signal (allowed since v19): history length
          <span data-testid="history">{{ history().length }}</span></p>
        <p>debounced save via onCleanup: <span data-testid="saved">{{ lastSaved() }}</span></p>
      </div>

      <div class="card">
        <div #box data-testid="box" [style.width.px]="width()" style="background:#e9e3ff;height:20px"></div>
        <button (click)="width.set(width() + 40)">wider</button>
        <p>afterRenderEffect measured: <span data-testid="measured">{{ measured() }}</span>px</p>
      </div>

      <div class="card">
        <button (click)="clicks$.next()">emit</button>
        <p>toSignal(observable): <span data-testid="clicks">{{ clickCount() }}</span></p>
      </div>
    </section>
  `,
})
export class EffectsDemo {
  readonly draft = signal('');
  readonly history = signal<string[]>([]);
  readonly lastSaved = signal('');
  readonly width = signal(80);
  readonly measured = signal(0);
  readonly box = viewChild.required<ElementRef<HTMLDivElement>>('box');

  readonly clicks$ = new Subject<void>();
  readonly clickCount = toSignal(
    this.clicks$.pipe(
      scan((n) => n + 1, 0),
      map((n) => n),
    ),
    { initialValue: 0 },
  );

  constructor(store: DraftStore) {
    // 1. effect that writes another signal - no allowSignalWrites needed (v19+)
    effect(() => {
      const value = this.draft();
      if (value) {
        this.history.update((h) => [...h, value]);
      }
    });

    // 2. effect with cleanup: a debounce. Cleanup runs before the next execution / on destroy.
    effect((onCleanup) => {
      const value = this.draft();
      const handle = setTimeout(() => {
        store.save(value);
        this.lastSaved.set(value);
      }, 300);
      onCleanup(() => clearTimeout(handle));
    });

    // 3. afterRenderEffect: read the DOM after Angular rendered the new width.
    afterRenderEffect({
      read: () => {
        this.width(); // dependency
        this.measured.set(this.box().nativeElement.getBoundingClientRect().width);
      },
    });
  }
}
