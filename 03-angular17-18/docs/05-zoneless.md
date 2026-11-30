# 05 - Zoneless change detection (experimental in 18)

| | |
|---|---|
| API | `provideExperimentalZonelessChangeDetection(): EnvironmentProviders` (`@angular/core`) |
| Introduced | Angular **18.0** |
| Status in 18.x | **`@experimental`** (verified in `@angular/core@18.2.14` typings). Later: developer preview in 20.0, stable as `provideZonelessChangeDetection()` in 20.2 (not verified by this POC) |
| Replaces | zone.js-driven change detection (`provideZoneChangeDetection()`) |
| Related | `provideExperimentalCheckNoChangesForDebug()` (18, experimental), `ChangeDetectorRef.markForCheck()`, signals |
| POC | the **whole app** is zoneless (`app.config.ts`, `polyfills: []`); demo route `/zoneless` - `features/zoneless/` |

## What it is

Historically Angular relied on **zone.js**, which monkey-patches every async browser API (`setTimeout`, Promises,
`addEventListener`, XHR/fetch...) so Angular knows "something might have changed" and runs change detection over the
whole tree (or the dirty OnPush parts).

Zoneless mode removes that dependency. Angular instead schedules change detection only when it is **notified**:

| Notification | Example |
|---|---|
| A signal read in a template changes | `this.ticks.update(t => t + 1)` from anywhere (timer, fetch, WebSocket) |
| Template / host event listener fires | `(click)="..."` |
| `ChangeDetectorRef.markForCheck()` | manual escape hatch; `AsyncPipe` calls it for you |
| `ComponentRef.setInput()` | dynamic components, tests |
| View attached/removed, router navigation, `@defer` state change | framework-internal |

Things that **no longer** trigger change detection: `setTimeout`/`setInterval`/Promise callbacks that only mutate plain
fields, third-party callbacks, `NgZone.onMicrotaskEmpty`/`onStable` (they never emit with zoneless - NgZone becomes a no-op).

## Why

- Smaller bundle (zone.js 0.14 minified is ~37-39 kB raw: `zone.umd.min.js` 37,280 B in this install) and faster startup.
- No overhead from patching every async API; fewer unnecessary CD cycles.
- Better stack traces / debugging (no zone frames).
- Interop with native `async/await` (zone.js can't patch native async functions, so the CLI downlevels them for zone apps).
- Composes with libraries/micro-frontends that don't want global monkey-patching.

## Enabling it (POC)

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideExperimentalZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
  ],
};
```

```jsonc
// angular.json -> build.options
"polyfills": []        // was ["zone.js"]; keeping zone.js loaded logs warning NG0914 (seen in the test run)
```

Result: the production build has **no polyfills chunk** (see [04](04-build-system.md)).

## A zoneless-friendly component (from the POC)

```ts
@Component({ selector: 'app-zoneless-demo', standalone: true, templateUrl: './zoneless-demo.component.html' })
export class ZonelessDemoComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  /** 1. signal: updating it from ANY async callback schedules change detection */
  readonly ticks = signal(0);
  readonly status = computed(() => (this.ticks() % 2 === 0 ? 'even' : 'odd'));

  /** 2. plain field mutated in setTimeout: NOT rendered without zone.js */
  plainCounter = 0;

  /** 3. plain field + markForCheck(): the manual escape hatch */
  markedCounter = 0;

  readonly asyncResult = signal<string | null>(null);

  startTicking(periodMs = 1000) {
    this.intervalId = setInterval(() => this.ticks.update((t) => t + 1), periodMs);
  }

  bumpPlainLater(delayMs = 20) {
    setTimeout(() => this.plainCounter++, delayMs);   // view stays stale
  }

  bumpMarkedLater(delayMs = 20) {
    setTimeout(() => {
      this.markedCounter++;
      this.cdr.markForCheck();                          // tells the zoneless scheduler to run CD
    }, delayMs);
  }

  async loadData() {
    const value = await new Promise<string>((r) => setTimeout(() => r('loaded at tick ' + this.ticks()), 50));
    this.asyncResult.set(value);                        // signal -> renders
  }
}
```

The component deliberately uses **Default** change detection so the demo isolates the zone.js effect: with OnPush,
case 2 would be stale *even with* zone.js (OnPush views only refresh when marked dirty). Real zoneless-ready code
should be OnPush-compatible anyway.

## Testing (`zoneless-demo.component.spec.ts`)

```ts
TestBed.configureTestingModule({
  imports: [ZonelessDemoComponent],
  providers: [provideExperimentalZonelessChangeDetection()],
});
fixture = TestBed.createComponent(ZonelessDemoComponent);
await fixture.whenStable();          // let the scheduler render - no detectChanges() calls

it('a plain field mutated in setTimeout is NOT rendered', async () => {
  el.querySelector<HTMLButtonElement>('.bump-plain')!.click();
  await fixture.whenStable();
  await wait(60);
  await fixture.whenStable();
  expect(component.plainCounter).toBe(1);
  expect(text('.plain')).toBe('0');  // stale view
});
```

Verified behaviours:
1. `TestBed.inject(NgZone) instanceof NgZone` is `false` (a no-op zone is used).
2. Signal updated by `setInterval` -> DOM updated with no `detectChanges()`.
3. `(click)` listener -> DOM updated.
4. Plain field in `setTimeout` -> **stale** DOM (the thing that breaks without zone.js).
5. Plain field + `markForCheck()` -> updated.
6. `async/await` result written to a signal -> updated.
7. **Contrast test** - same component, no zoneless provider, zone.js + `fixture.autoDetectChanges(true)`: the plain-field case *does* render `1`.

Note: the Karma test bundle still loads `zone.js` + `zone.js/testing` (needed by the other specs, `fakeAsync`, etc.), so
zoneless specs log `NG0914: The application is using zoneless change detection, but is still loading Zone.js` - harmless.

## What breaks without zone.js (migration checklist)

| Breaks | Fix |
|---|---|
| Plain fields mutated in `setTimeout`/`subscribe`/Promise callbacks (Default CD components) | Use signals, `AsyncPipe`, or `markForCheck()` |
| `NgZone.onStable` / `onMicrotaskEmpty` / `isStable` subscriptions | Use `afterNextRender()` / `afterRender()` |
| `NgZone.run()` / `runOutsideAngular()` | Become no-ops (harmless but pointless) |
| `ComponentFixture.detectChanges()`-heavy tests that rely on `fakeAsync`/`tick` auto CD | `await fixture.whenStable()`; `fakeAsync` requires zone.js |
| Third-party libs that expect zone (some older UI libs, `ngx-*` that use `NgZone.onStable`) | Upgrade, or wrap their callbacks with `markForCheck()` |
| SSR "app is stable" detection based on zone | register async work with `ExperimentalPendingTasks` (18, `@experimental`) so SSR waits for it |

Gradual path: make components **OnPush + signals** first (they work in both modes), then switch the provider.

**Hybrid scheduling in 18 (zone apps too):** from 18.0, even zone.js-based apps schedule change detection for the
notifications above when they happen *outside* the Angular zone (e.g. a signal set inside `runOutsideAngular`).
The opt-out `provideZoneChangeDetection({ ignoreChangesOutsideZone: true })` exists in 18.2 but is already marked
`@deprecated` in the typings ("we do not believe it should ever be disabled"). Not exercised in this POC.

## Pitfalls

- It's **experimental** in 18 - API name and behaviour changed later (renamed to `provideZonelessChangeDetection` in 20.2).
- Removing the provider but leaving `polyfills: []` = no change detection from async at all - keep both in sync.
- `fakeAsync`/`tick` need zone.js; zoneless tests use real time + `whenStable()`.
- `ExpressionChangedAfterItHasBeenChecked`-style bugs can surface differently; use `provideExperimentalCheckNoChangesForDebug()` to find bindings that change without notification.

## Interview Q&A

**Q1. How does Angular know when to re-render without zone.js?**
Notifications: signal changes read by templates, template/host events, `markForCheck()` (incl. `AsyncPipe`), `setInput`, view attach/detach.

**Q2. How do you enable zoneless in Angular 18?**
`provideExperimentalZonelessChangeDetection()` in `bootstrapApplication` providers and remove `zone.js` from `polyfills`.

**Q3. What breaks?**
Plain-field mutations in async callbacks, `NgZone.onStable/onMicrotaskEmpty`-based code, `fakeAsync` tests, libraries depending on zone.

**Q4. Is it production-ready in 18?**
No - experimental; Angular recommended it for experimentation and new OnPush+signals code.

**Q5. Does zoneless require signals?**
No, but signals are the ergonomic path; `markForCheck()`/`AsyncPipe` also work. OnPush-compatible components "just work".

**Q6. How do you test a zoneless component?**
Add the provider to `TestBed`, trigger events, `await fixture.whenStable()` and assert - avoid relying on `detectChanges()` so the test proves notifications happen.
