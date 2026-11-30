# 03 - Zoneless change detection

| API | Introduced | Status |
|---|---|---|
| `provideExperimentalZonelessChangeDetection()` | 18.0 | experimental in 18/19. **Not present in the 20.3 typings** (renamed) |
| `provideZonelessChangeDetection()` | 20.0 | developer preview in 20.0, **stable since 20.2** (`@publicApi 20.2` in the typings) |

POC: **the whole app is zoneless.** `app.config.ts` uses `provideZonelessChangeDetection()`, `zone.js` was removed
from the `polyfills` arrays of both the `build` and `test` targets in `angular.json`, and every spec provides
`provideZonelessChangeDetection()`. The demo route is `/zoneless` (`features/zoneless/zoneless-demo.ts`).

## What it is

Without zone.js, Angular no longer patches `setTimeout`, `Promise`, `addEventListener`, XHR and so on
to find out when "something may have changed". Change detection is **scheduled only by explicit notifications**.
According to the `provideZonelessChangeDetection` JSDoc in 20.3, these are:

- `ChangeDetectorRef.markForCheck()` (also called by `AsyncPipe`)
- `ComponentRef.setInput()`
- updating a signal that is read in a template
- bound host or template listeners firing
- attaching a view that was marked dirty
- removing a view
- registering a render hook

## What it replaces

`provideZoneChangeDetection({ eventCoalescing: true })` plus `zone.js` in polyfills. In v20 that is still the
CLI default when you answer "No" to the zoneless prompt. In the experimental era (v18/19) the same feature was called
`provideExperimentalZonelessChangeDetection()`.

## Why use it

- **Smaller bundle and faster start.** No zone.js (about 30 kB raw) and no monkey-patching.
- **Better performance.** No change detection after every unrelated timer, `mousemove` or third-party callback.
- **Readable stack traces and async debugging.** No zone frames.
- **Native `async/await`.** zone.js forced the CLI to downlevel `async/await` so it could patch it.
- It fits the signals model: OnPush + signals already notify precisely.

## Migration notes

1. Make components OnPush-compatible: state in signals, `AsyncPipe`, or `markForCheck()`.
2. Replace `provideZoneChangeDetection(...)` with `provideZonelessChangeDetection()`.
3. Remove `zone.js` (and `zone.js/testing`) from `angular.json` `polyfills` for both build and test, then uninstall it.
4. Remove `NgZone.onStable`, `onMicrotaskEmpty` and `isStable` usages. Use `afterNextRender` or `afterEveryRender` instead.
   `NgZone.run()` and `runOutsideAngular()` still exist and are harmless, but they no longer matter.
5. Tests: add `provideZonelessChangeDetection()`, replace `fixture.detectChanges()` with `await fixture.whenStable()`,
   and replace `fakeAsync`/`tick` (which need zone.js) with real awaits or jasmine/vitest clocks.
6. SSR: Angular uses `PendingTasks` to know when the app is stable. Resources and `HttpClient` already register
   pending tasks. Custom async work that must finish before serialisation should use `PendingTasks` or
   `pendingUntilEvent()` (developer preview, from `@angular/core/rxjs-interop`).

## Pitfalls

- **Plain field mutations in async callbacks do not refresh the view.** This is the classic bug, and the POC
  demonstrates and tests it:
  ```ts
  startPlainTimer() { setTimeout(() => (this.timerPlain = 'done'), 10); }   // view stays 'idle'
  startSignalTimer() { setTimeout(() => this.timerSignal.set('done'), 10); } // view updates
  ```
  The fix is to use a signal, or call `markForCheck()`.
- Third-party libraries that rely on zone.js (some older UI kits, and `NgZone.onStable` waits) can break.
- `fakeAsync()` and `waitForAsync()` require zone.js.
- `ExpressionChangedAfterItHasBeenChecked` still exists in dev mode (the `checkNoChanges` pass).
- `provideBrowserGlobalErrorListeners()` (added to new v20 projects) restores global error reporting that
  zone.js used to provide implicitly, by forwarding `error` and `unhandledrejection` events to `ErrorHandler`.

## Code from the POC

`app.config.ts`:

```ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([fakeBackendInterceptor])),
    provideClientHydration(withEventReplay(), withIncrementalHydration()),
  ],
};
```

`angular.json` (build target): there is no `polyfills` entry at all. The test target has `"polyfills": []`.

`zoneless-demo.spec.ts`:

```ts
it('does NOT update for a plain field mutated in setTimeout until markForCheck()', async () => {
  const fixture = TestBed.createComponent(ZonelessDemo);
  await fixture.whenStable();

  fixture.componentInstance.startPlainTimer(5);
  await wait(20);
  await fixture.whenStable();
  expect(fixture.componentInstance.timerPlain).toBe('done');
  expect(text(fixture.nativeElement, 'timer-plain')).toBe('idle'); // stale view

  fixture.componentInstance.refresh();                              // markForCheck()
  await fixture.whenStable();
  expect(text(fixture.nativeElement, 'timer-plain')).toBe('done');
});
```

The spec also asserts `typeof Zone === 'undefined'` at runtime, which proves zone.js is not loaded in the test bundle.

## Interview Q&A

**Q1. How does Angular know when to run change detection without zone.js?**
Through notifications: signal writes that a template reads, template and host listeners, `markForCheck()` (including `AsyncPipe`),
`setInput()`, and view attach/detach. Each of these schedules a single `ApplicationRef.tick()`.

**Q2. My component sets `this.data = result` inside a `subscribe()` and the view does not update after going zoneless. Why?**
Nothing notified Angular. Put the data in a signal (`toSignal` or `signal.set`), use the `async` pipe, or call `markForCheck()`.

**Q3. Is zoneless production-ready in v20?**
It was developer preview in 20.0 and became stable in 20.2. The typings mark `provideZonelessChangeDetection` as `@publicApi 20.2`.

**Q4. How do you test zoneless components?**
Provide `provideZonelessChangeDetection()` in TestBed, remove zone.js from the test polyfills, and use
`await fixture.whenStable()` instead of `detectChanges()`. Avoid `fakeAsync`, because it needs zone.js.

**Q5. Does zoneless require OnPush?**
No, but OnPush plus signals is the natural fit. With zoneless, Default-strategy components are still
checked whenever a tick runs. The difference is that ticks only happen after a notification.

**Q6. What about SSR stability without zone.js?**
Angular uses the `PendingTasks` service. HttpClient, resources and the router already contribute to it. For your own
async work, use `PendingTasks.run()` or the `pendingUntilEvent()` RxJS operator.
