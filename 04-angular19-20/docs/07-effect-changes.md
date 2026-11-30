# 07 - `effect()` timing changes, `afterRenderEffect()`, `toSignal()`, stable in v20

| API / change | Introduced | Status at v19 | Status at v20 (typings) |
|---|---|---|---|
| `effect()` | 16.0 | developer preview, **new timing semantics in 19.0** | **stable** (`@publicApi 20.0`) |
| Signal writes in effects allowed by default (`allowSignalWrites` no-op) | 19.0 | stable behaviour | `allowSignalWrites` is `@deprecated` |
| `afterRenderEffect()` | 19.0 | experimental | stable (`@publicApi`) |
| `afterRender()` renamed `afterEveryRender()` | 20.0 | n/a | `afterEveryRender` / `afterNextRender` are `@publicApi 20.0` |
| `toSignal()` / `toObservable()` | 16.0 | developer preview | stable (`toObservable` is `@publicApi 20.0`) |
| `TestBed.flushEffects()` replaced by `TestBed.tick()` | 20.0 | n/a | `tick()` is `@publicApi 20.0`; `flushEffects()` is `@deprecated use TestBed.tick() instead` |

POC: `features/effects/effects-demo.ts` (route `/effects`, `RenderMode.Client`) and `effects-demo.spec.ts`.

## What changed in v19

Before v19, every effect was queued as a **microtask** after the code that triggered it. That ordering was
hard to predict relative to change detection, and Angular blocked signal writes inside effects unless you passed
`allowSignalWrites: true`.

From v19 there are two kinds of effect:

| Kind | Created where | When it runs |
|---|---|---|
| **Component effect** | in a component/directive (injection context with a node injector) | **during change detection**, as part of refreshing that component's view, *before* its template is checked. Parent effects run before child effects |
| **Root effect** | in a service, or with `{ injector }` for an environment injector | as part of `ApplicationRef.tick()`, **before** any component is checked |

Consequences:
- An effect that reads `input()`s sees their *current* values for that change detection pass.
- An effect that writes a signal used in its own component's template is picked up in the **same** pass. No
  `ExpressionChangedAfterItHasBeenChecked` error and no extra tick.
- Signal writes are allowed by default. `allowSignalWrites` is now a deprecated no-op.
- Effects never run synchronously when created. They are scheduled.

## What `afterRenderEffect` adds

`effect()` runs *before* rendering. When you need the DOM after Angular has updated it (measuring, focusing,
or third-party DOM libraries), use `afterRenderEffect`. It is a signal-tracking effect that runs after
rendering, optionally split into phases (`earlyRead`, `write`, `mixedReadWrite`, `read`) to avoid layout
thrashing. Each phase re-runs only if its tracked signals (or the previous phase's return value) changed.

## When and why to use effects

Effects are for **side effects that leave the signal world**: logging, `localStorage`, analytics, imperative
third-party APIs, and debounced saves. Do **not** use an effect to derive state:
- derived value: use `computed()`
- resettable derived value: use `linkedSignal()` (doc 01)
- async derived value: use `resource()` / `httpResource()` (doc 02)

## Migration notes

- Remove `allowSignalWrites: true`. It does nothing now.
- If tests relied on effects running as microtasks (`await Promise.resolve()`), switch to `TestBed.tick()`
  or `await fixture.whenStable()`.
- Rename `TestBed.flushEffects()` to `TestBed.tick()` (v20), and `afterRender` to `afterEveryRender` (v20; `ng update` migrates it).
- The v19 timing change can reorder effects. Code that depended on "effect runs after the view updated" should
  move to `afterRenderEffect` / `afterNextRender`.

## Pitfalls

- **Infinite loops.** An effect that reads and writes the same signal loops forever. Use `untracked()` for the read,
  or redesign with `computed`.
- **Effects that sync signals.** Writing B from A inside an effect is allowed now, but it is still an anti-pattern
  when `computed` or `linkedSignal` would do.
- **Cleanup.** Use the `onCleanup` callback for timers and subscriptions. It runs before the next execution and when the effect is destroyed.
- **Injection context.** `effect()` needs an injection context (a field initialiser or constructor), or `{ injector }`.
- **SSR.** Effects run on the server too. Guard browser-only APIs, or put the code in `afterNextRender` or
  `afterRenderEffect`, which do not run on the server.

## Code from the POC

```ts
constructor(store: DraftStore) {
  // 1. effect that writes another signal - no allowSignalWrites needed (v19+)
  effect(() => {
    const value = this.draft();
    if (value) this.history.update((h) => [...h, value]);
  });

  // 2. debounce with onCleanup
  effect((onCleanup) => {
    const value = this.draft();
    const handle = setTimeout(() => { store.save(value); this.lastSaved.set(value); }, 300);
    onCleanup(() => clearTimeout(handle));
  });

  // 3. read the DOM after render
  afterRenderEffect({
    read: () => {
      this.width(); // dependency
      this.measured.set(this.box().nativeElement.getBoundingClientRect().width);
    },
  });
}

readonly clickCount = toSignal(this.clicks$.pipe(scan((n) => n + 1, 0)), { initialValue: 0 });
```

Test (`effects-demo.spec.ts`) using the v20 testing API:

```ts
const count = signal(0);
const seen: number[] = [];
TestBed.runInInjectionContext(() => effect(() => seen.push(count())));

expect(seen).toEqual([]);   // scheduled, not synchronous
TestBed.tick();             // v20 replacement for flushEffects()
expect(seen).toEqual([0]);

count.set(1);
count.set(2);
TestBed.tick();
expect(seen).toEqual([0, 2]); // batched: intermediate value 1 never observed
```

The debounce test checks that only `'hello'` is saved after typing `h`, `he`, `hello`, and that destroying the
fixture runs the cleanup, so a pending `'bye'` is never saved.

## Interview Q&A

**Q1. When does a component effect run in v19+?**
During change detection, when Angular refreshes that component, before its template is checked. Root effects
run at the start of `ApplicationRef.tick()`, before any component.

**Q2. Can an effect write to a signal?**
Yes, since v19, by default. `allowSignalWrites` is deprecated. Prefer `computed` or `linkedSignal` for derived state, though.

**Q3. What is the difference between `effect` and `afterRenderEffect`?**
`effect` runs before the view is rendered, for state-level side effects. `afterRenderEffect` runs after the DOM
was updated, in optional read/write phases, for DOM measurement or manipulation. It does not run on the server.

**Q4. How do you flush effects in a unit test in v20?**
`TestBed.tick()`, which runs effects and change detection. `TestBed.flushEffects()` is deprecated. In a
component test, `await fixture.whenStable()` also works.

**Q5. If I set a signal twice synchronously, how many times does the effect run?**
Once, with the latest value. Effects are scheduled and batched, which the POC's root effect test asserts.

**Q6. Which signal and interop APIs became stable in v20?**
`effect`, `linkedSignal`, `toSignal`, `toObservable`, `afterRenderEffect`, `afterEveryRender` and `afterNextRender`.
`resource`, `rxResource` and `httpResource` remain experimental, and `pendingUntilEvent` is developer preview.
