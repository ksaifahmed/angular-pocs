import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal } from '@angular/core';

/**
 * The whole app runs with provideZonelessChangeDetection() and without zone.js.
 * Change detection is only scheduled by: signal writes read in a template, template/host event
 * listeners, markForCheck() (incl. AsyncPipe), ComponentRef.setInput(), attaching dirty views.
 * A plain field mutated inside setTimeout does NOT refresh the view on its own.
 */
@Component({
  selector: 'app-zoneless-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>Zoneless change detection</h2>
      <p>zone.js loaded: <strong data-testid="zone">{{ zoneLoaded }}</strong></p>

      <div class="card">
        <h3>1. Signal + event listener (always works)</h3>
        <button (click)="count.set(count() + 1)">+1</button>
        <span data-testid="count">{{ count() }}</span>
      </div>

      <div class="card">
        <h3>2. Signal written from setTimeout (works - signal notifies the scheduler)</h3>
        <button (click)="startSignalTimer()">start</button>
        <span data-testid="timer-signal">{{ timerSignal() }}</span>
      </div>

      <div class="card">
        <h3>3. Plain field written from setTimeout (stale until something notifies)</h3>
        <button (click)="startPlainTimer()">start</button>
        <button (click)="refresh()">markForCheck()</button>
        <span data-testid="timer-plain">{{ timerPlain }}</span>
      </div>
    </section>
  `,
})
export class ZonelessDemo {
  private readonly cdr = inject(ChangeDetectorRef);
  readonly zoneLoaded = typeof (globalThis as { Zone?: unknown }).Zone !== 'undefined';

  readonly count = signal(0);
  readonly timerSignal = signal('idle');
  timerPlain = 'idle';

  startSignalTimer(delayMs = 10) {
    setTimeout(() => this.timerSignal.set('done'), delayMs);
  }

  startPlainTimer(delayMs = 10) {
    setTimeout(() => (this.timerPlain = 'done'), delayMs);
  }

  refresh() {
    this.cdr.markForCheck();
  }
}
