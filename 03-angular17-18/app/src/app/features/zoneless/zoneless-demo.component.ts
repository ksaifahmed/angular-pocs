import { ChangeDetectorRef, Component, DestroyRef, computed, inject, signal } from '@angular/core';

/**
 * v18 experimental zoneless (app.config.ts uses provideExperimentalZonelessChangeDetection(),
 * and zone.js is NOT in the build polyfills).
 *
 * Without zone.js, Angular no longer learns about "something async happened" from monkey-patched
 * setTimeout/Promise/XHR. Change detection is scheduled only by:
 *   - a signal read in a template being set
 *   - template/host event listeners  ((click) etc.)
 *   - ChangeDetectorRef.markForCheck()  (AsyncPipe calls it for you)
 *   - ComponentRef.setInput(), attaching views, router navigation...
 *
 * This component shows the three cases side by side.
 */
@Component({
  selector: 'app-zoneless-demo',
  standalone: true,
  // Deliberately DEFAULT change detection: this isolates the effect of zone.js. With OnPush the plain-field
  // example would stay stale even WITH zone.js (OnPush views only refresh when marked dirty), which would hide
  // the point of the demo. Zoneless-ready code should be OnPush-compatible anyway (signals / markForCheck).
  templateUrl: './zoneless-demo.component.html',
})
export class ZonelessDemoComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  /** 1. signal: updating it from ANY async callback schedules change detection */
  readonly ticks = signal(0);
  readonly status = computed(() => (this.ticks() % 2 === 0 ? 'even' : 'odd'));

  /** 2. plain field mutated in setTimeout: NOT rendered without zone.js (until something else triggers CD) */
  plainCounter = 0;

  /** 3. plain field + markForCheck(): the manual escape hatch */
  markedCounter = 0;

  readonly asyncResult = signal<string | null>(null);

  private intervalId: ReturnType<typeof setInterval> | undefined;
  readonly running = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTicking());
  }

  startTicking(periodMs = 1000) {
    if (this.intervalId) return;
    this.running.set(true);
    this.intervalId = setInterval(() => this.ticks.update((t) => t + 1), periodMs);
  }

  stopTicking() {
    clearInterval(this.intervalId);
    this.intervalId = undefined;
    this.running.set(false);
  }

  bumpPlainLater(delayMs = 20) {
    setTimeout(() => this.plainCounter++, delayMs); // view will be stale in a zoneless app
  }

  bumpMarkedLater(delayMs = 20) {
    setTimeout(() => {
      this.markedCounter++;
      this.cdr.markForCheck(); // tells the zoneless scheduler to run CD
    }, delayMs);
  }

  async loadData() {
    // a Promise/fetch without zone.js: write the result into a signal
    const value = await new Promise<string>((resolve) => setTimeout(() => resolve('loaded at tick ' + this.ticks()), 50));
    this.asyncResult.set(value);
  }
}
