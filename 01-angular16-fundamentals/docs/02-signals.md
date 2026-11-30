# 02 - Signals (developer preview in Angular 16)

POC route: `/signals` - code in `app/src/app/signals/`. Signals are also used with OnPush in
`change-detection/` (see doc 03).

## 1. Concepts
A **signal** is a wrapper around a value that tells interested consumers when the value changes. Reading a
signal (`count()`) inside a reactive context (a template, `computed`, or `effect`) **registers a dependency**.

| API | Purpose |
|---|---|
| `signal(initial)` | writable signal: `.set(v)`, `.update(fn)`, `.mutate(fn)` (v16 only, removed in v17), `.asReadonly()` |
| `computed(() => ...)` | derived, read-only, **lazy** and **memoized**. Recomputes only when a dependency changed *and* someone reads it |
| `effect(() => ...)` | side effect that re-runs when the signals it read change. Needs an injection context (or `{ injector }`) and is destroyed with it |
| `toSignal(obs$, opts)` | Observable -> Signal. Subscribes immediately and unsubscribes on destroy. Needs `initialValue` or `requireSync: true`, otherwise the value starts as `undefined` |
| `toObservable(sig)` | Signal -> Observable. Uses an effect internally, so it emits asynchronously (on the next effect flush) |

Equality: by default signals use `Object.is`. Setting the same primitive, or the same object reference,
doesn't notify. A custom `equal` function can be passed in the options.

**How effects run in v16:** effects are queued and flushed **during change detection** (at the start of
refreshing a view, and once more at the end of `ApplicationRef.tick`). So in tests,
`fixture.detectChanges()` flushes effects. `TestBed.flushEffects()` only exists from v17.1. Writing to signals
inside an effect throws unless you pass `{ allowSignalWrites: true }`.

## 2. When / why / trade-offs
- **Why**: fine-grained, synchronous, glitch-free reactivity without RxJS boilerplate. Templates that read
  signals mark OnPush views dirty automatically, which prepares for zoneless apps (still in the future in v16).
- **Signals vs RxJS**: signals hold *state* (always have a current value, synchronous). RxJS models *events
  over time* (debounce, cancellation, retries, websockets). Use both and bridge with `toSignal`/`toObservable`,
  as the POC search does.
- **computed vs effect**: if you're deriving a value, use `computed`. Use `effect` only for side effects
  (logging, localStorage, imperative DOM/3rd-party APIs). Using effects to sync one signal into another is an
  anti-pattern.
- **Developer preview** in v16: the API changed afterwards (`mutate` was removed in v17, signal inputs and
  `model()` came in 17.1+). Mention this in interviews.

## 3. Pitfalls
- Forgetting the parentheses: `{{ count }}` renders the function, `{{ count() }}` renders the value.
- **Mutating** an array or object in place and returning the same reference from `update`: dependents don't
  update (the test "signals compare with Object.is" demonstrates the stale value). Always return a new
  reference, or use `mutate` in v16 only.
- Creating `effect()` or `toSignal()` outside an injection context gives NG0203. Pass `{ injector }` if needed.
- `toSignal` without `initialValue` gives a type of `T | undefined`.
- Expecting an effect to run synchronously after `set()`: it runs at the next flush (change detection in v16).
- Conditional reads inside `computed`: only the signals actually read on the last run are dependencies.
  That's correct behaviour, but it can surprise people.

## 4. Interview Q&A
**Q1. What is the difference between `computed` and `effect`?**
`computed` returns a new read-only signal whose value is derived purely from other signals. It's lazy and
memoized. `effect` returns nothing useful (an `EffectRef` for destroy) and exists to run side effects whenever
its dependencies change. It's scheduled, not synchronous.

**Q2. Is `computed` recalculated every time it's read?**
No. It caches the last value and recomputes only if one of its dependencies changed since the last read. The
POC test counts runs: reading twice runs once, setting the same value doesn't rerun it.

**Q3. How do signals interact with OnPush change detection?**
When a signal read in a component's template changes, Angular marks that view (and its ancestors) for check,
the same way the `async` pipe does with `markForCheck`. So OnPush components update without manual
`markForCheck` (see the `signal` row of the CD demo).

**Q4. How do you convert between Observables and signals?**
`toSignal(obs$, { initialValue })` subscribes and exposes the latest value. It unsubscribes when the injection
context is destroyed. `toObservable(sig)` emits the signal's value via an effect. The POC chains
`toObservable(query) -> debounceTime -> switchMap(fakeSearch) -> toSignal`.

**Q5. Why does toObservable emit only once for `set(2); set(3)`?**
It's built on an effect. Effects run on flush and see only the settled latest value, so signals are
glitch-free and intermediate values are skipped. If you need every event, use a Subject/Observable.

**Q6. What changed for signals after v16?**
`mutate` was removed (v17). `effect` scheduling changed, and `allowSignalWrites` was deprecated in v19.
Signal-based `input()`, `model()`, `output()` and signal queries arrived in v17.1-17.3. Signals became stable
in v17 (core) and later. In v16 they are a developer preview.

## 5. Code from the POC
`signals/signals-page.component.ts`:
```ts
readonly count = signal(0);
readonly double = computed(() => this.count() * 2);
readonly parity = computed(() => (this.count() % 2 === 0 ? 'even' : 'odd'));

readonly todos = signal<string[]>([]);
readonly todoSummary = computed(() => `${this.todos().length} todo(s)`);

readonly query = signal('');
readonly results = toSignal(
  toObservable(this.query).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap((q) => fakeFrameworkSearch(q))
  ),
  { initialValue: [] as string[] }
);

constructor() {
  effect(() => {
    this.effectLog.push(`effect saw count = ${this.count()}`);
  });
}

increment(): void { this.count.update((c) => c + 1); }

addTodo(text: string): void {
  const t = text.trim();
  if (!t) return;
  this.todos.update((list) => [...list, t]); // new reference!
}
```
Template:
```html
count = {{ count() }}, double = {{ double() }}, parity = {{ parity() }}
<button (click)="increment()">+1 (update)</button>
<button (click)="count.set(0)">reset (set)</button>
```
Fake backend (`signals/fake-search.ts`):
```ts
export function fakeFrameworkSearch(term: string, latencyMs = 200): Observable<string[]> {
  const t = term.trim().toLowerCase();
  const result = t ? FRAMEWORKS.filter((f) => f.toLowerCase().includes(t)) : [];
  return of(result).pipe(delay(latencyMs));
}
```

Testing effects in v16 (`signals/signals.spec.ts`). Change detection flushes the effect queue:
```ts
fixture.detectChanges();            // initial effect run
cmp.increment(); cmp.increment();
expect(cmp.effectLog.length).toBe(1); // not synchronous
fixture.detectChanges();
expect(cmp.effectLog).toEqual(['effect saw count = 0', 'effect saw count = 2']);
```

## 6. Tests (`signals/signals.spec.ts`)
- `signal` set/update. `computed` is lazy and memoized (counts runs), and the `Object.is` mutation pitfall.
- `toSignal` with `requireSync` on a BehaviorSubject.
- `effect` runs at flush, batches two writes, and stops after `EffectRef.destroy()`.
- `toObservable` emits only settled values.
- DOM: signal/computed rendering, immutable todo updates, and the debounced `toObservable -> switchMap ->
  toSignal` search under `fakeAsync`.
