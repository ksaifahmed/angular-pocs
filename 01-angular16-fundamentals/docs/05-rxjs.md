# 05 - RxJS Essentials for Angular

POC route: `/rxjs` - code in `app/src/app/rxjs/`.

## 1. Concepts

### Higher-order mapping ("flattening") operators
All four map each source value to an **inner observable** and subscribe to it. They differ in what happens
when a new source value arrives while an inner one is still running:

| Operator | Policy | Typical use |
|---|---|---|
| `mergeMap` | run all concurrently, emit in completion order | independent parallel requests (e.g. delete many) |
| `concatMap` | queue, one at a time, preserve order | ordered writes, saves that must not overlap |
| `switchMap` | **cancel** the previous inner, keep only the latest | type-ahead search, route param -> load |
| `exhaustMap` | **ignore** new values while busy | login/submit button, prevent double submits |

POC scenario (`rxjs/flattening.ts`): clicks at 0/100/200 ms, requests take 250/50/150 ms.

```
time (ms)   0    100  150  200  250  300  350  450
clicks      1    2         3
mergeMap              r2        r1        r3          -> 2, 1, 3
concatMap                       r1   r2        r3     -> 1, 2, 3
switchMap   (1 cancelled) r2   (3 starts)      r3     -> 2, 3
exhaustMap  (2,3 ignored)       r1                    -> 1
```

### Type-ahead pipeline
`valueChanges -> debounceTime(300) -> map(trim) -> distinctUntilChanged() -> switchMap(search)`, rendered
with the `async` pipe.

### Hot vs cold, shareReplay
An HTTP-like observable is **cold**: every subscriber triggers its own execution (its own request).
`shareReplay({ bufferSize: 1, refCount })` multicasts one execution and **replays** the last value to late
subscribers. With `refCount: false` the source stays subscribed forever (a cache that lives as long as the
service). With `refCount: true` it unsubscribes when the subscriber count drops to 0.

### Avoiding leaks
A subscription that's never unsubscribed keeps its callbacks, and everything they capture, alive. Long-lived
sources (interval, store, websockets, `valueChanges` of a longer-lived form) leak. HTTP and `of(...)` complete
on their own. Tools:
- `async` pipe (subscribe and unsubscribe with the view, plus `markForCheck`);
- `takeUntilDestroyed()` (v16) in an injection context, or `takeUntilDestroyed(destroyRef)`;
- `toSignal()` (auto-unsubscribes);
- legacy: `takeUntil(this.destroy$)` + `ngOnDestroy`.

## 2. When / why / trade-offs
- Pick the flattening operator by **concurrency policy**, not habit. `switchMap` on a POST can cancel a write
  that already reached the server. Use `concatMap` or `exhaustMap` for writes.
- `debounceTime` adds latency. `throttleTime`/`auditTime` suit continuous streams like scroll.
- `shareReplay` without `refCount` holds the subscription forever, which is fine for app-wide config and bad
  for per-component streams.
- Prefer declarative streams + `async` pipe over `subscribe()` + assigning fields (especially with OnPush).

## 3. Pitfalls
- Nested `subscribe` inside `subscribe`: no cancellation, error handling or ordering. Use a flattening
  operator.
- `distinctUntilChanged` on objects compares by reference. Pass a comparator or map to a primitive first.
- `catchError` placed on the outer stream completes it after the first error. Put it on the inner observable
  inside `switchMap` so the stream survives.
- Multiple `| async` on the same cold observable means multiple subscriptions/requests. Use `shareReplay`,
  `*ngIf="obs$ | async as v"`, or `toSignal`.
- `takeUntilDestroyed` must be the last operator (after `switchMap` etc.).
- In tests, a leaked `setInterval` makes `fakeAsync` fail with "periodic timer(s) still in the queue". That's
  a handy leak detector.

## 4. Interview Q&A
**Q1. switchMap vs mergeMap vs concatMap vs exhaustMap?**
They all flatten inner observables. `mergeMap` runs all concurrently. `concatMap` queues them in order.
`switchMap` cancels the previous inner when a new value arrives. `exhaustMap` ignores new values until the
current inner completes. Search uses `switchMap`, ordered saves use `concatMap`, parallel independent work uses
`mergeMap`, and a login button uses `exhaustMap`.

**Q2. Why debounceTime + distinctUntilChanged in a search box?**
`debounceTime` waits for a pause in typing, so there's no request per keystroke. `distinctUntilChanged` skips a
value equal to the previous one (e.g. after trimming). `switchMap` then makes sure only the response for the
latest term is shown.

**Q3. What does shareReplay solve and what's the refCount gotcha?**
It turns a cold observable into a shared, replaying one: one HTTP call for many subscribers, and late
subscribers get the cached value. With `refCount: false` (the default for `shareReplay(1)`) the inner
subscription is never torn down. That's fine for a global cache but leaks for streams like `interval`.

**Q4. How do you prevent memory leaks with subscriptions in Angular 16?**
Prefer the `async` pipe or `toSignal`. For imperative subscriptions use `takeUntilDestroyed()` (in the
constructor or field initializers) or `takeUntilDestroyed(this.destroyRef)` elsewhere. Finite observables
like HTTP complete on their own but are still worth cancelling on destroy.

**Q5. Subject vs BehaviorSubject vs ReplaySubject?**
`Subject` has no initial value and late subscribers miss past values. `BehaviorSubject` requires an initial
value and gives the current value to new subscribers (`.value` is available). `ReplaySubject(n)` replays the
last n values.

**Q6. How do you test time-based RxJS code?**
In Angular, `fakeAsync` + `tick(ms)` advances virtual time for `delay`, `debounceTime`, `timer` and
`interval`, as all the POC specs do. Alternatively RxJS `TestScheduler.run` with marble diagrams.

## 5. Code from the POC

Flattening (`rxjs/flattening.ts`):
```ts
export const REQUESTS: FakeRequest[] = [
  { id: 1, at: 0, takes: 250 },
  { id: 2, at: 100, takes: 50 },
  { id: 3, at: 200, takes: 150 },
];
export function clicks$(requests = REQUESTS) {
  return merge(...requests.map((r) => timer(r.at).pipe(map(() => r))));
}
export function fakeRequest(r: FakeRequest) {
  return timer(r.takes).pipe(map(() => `response ${r.id}`));
}
export function runFlattening(kind: FlatteningKind, requests = REQUESTS) {
  return clicks$(requests).pipe(OPERATORS[kind](fakeRequest));
}
```
Test (`rxjs/rxjs.spec.ts`), with timestamps from fakeAsync's virtual clock:
```ts
it('switchMap: a new click cancels the in-flight request', fakeAsync(() => {
  const r = record('switchMap');
  tick(1000);
  expect(r.log).toEqual(['response 2@150', 'response 3@350']);
}));
```

Search box (`rxjs/search-box.component.ts`). `SearchService` latency is 500 ms, deliberately longer than the
debounce, so cancellation can be seen:
```ts
readonly term = new FormControl('', { nonNullable: true });
readonly results$: Observable<string[]> = this.term.valueChanges.pipe(
  debounceTime(300),
  map((t) => t.trim()),
  distinctUntilChanged(),
  switchMap((t) => this.service.search(t))
);
```
```html
<li *ngFor="let r of results$ | async">{{ r }}</li>
```

shareReplay (`rxjs/config.service.ts`):
```ts
readonly config$ = defer(() => {
  this.fetchCount++;
  return of({ theme: 'dark', featureFlags: ['signals'] }).pipe(delay(300));
}).pipe(shareReplay({ bufferSize: 1, refCount: false }));
```
On the page, three `| async` on `config$` give `fetchCount = 1`. Three on the unshared version give 3.

Leaks (`rxjs/leak-demo.component.ts`):
```ts
// BAD
ngOnInit(): void {
  this.subscription = this.ticker.ticks().subscribe((v) => (this.value = v));
}
// GOOD
constructor() {
  inject(TrackedTicker).ticks().pipe(takeUntilDestroyed()).subscribe((v) => (this.value = v));
}
// GOOD
readonly ticks$ = inject(TrackedTicker).ticks();   // template: {{ ticks$ | async }}
```
`TrackedTicker.active` counts live subscriptions. After destroying all three demo components it shows 1: the
leaky one keeps running.

## 6. Tests (`rxjs/rxjs.spec.ts`)
- Exact emission values and virtual timestamps for all four operators, plus a partial timeline at 200 ms.
- Flattening demo component renders the switchMap result.
- Search: debounce (no call before 300 ms of quiet), distinct after trim, switchMap discarding the stale
  response.
- shareReplay: one execution plus replay to a late subscriber, vs three executions without. Page-level count.
- Leaks: `takeUntilDestroyed` and `async` drop the active count to 0. The manual subscription is still active
  and still updating after destroy.
