# 05: Resources: `resource`, `rxResource`, `httpResource` (stable in v22)

## What it is
A **Resource** is an async value exposed through signals. Every API here is `@publicApi 22.0` in the 22.3 typings.

```ts
interface Resource<T> {
  value: Signal<T>;                 // throws in 'error' state; use hasValue() first
  status: Signal<'idle'|'loading'|'reloading'|'error'|'resolved'|'local'>;
  error: Signal<Error | undefined>;
  isLoading: Signal<boolean>;
  snapshot: Signal<ResourceSnapshot<T>>;   // v22
  hasValue(): boolean;
}
// ResourceRef adds: set/update (→ 'local'), reload(), destroy(), asReadonly()
```

| API | Import | Loader |
|---|---|---|
| `resource({ params, loader \| stream, defaultValue?, equal?, injector?, id?, debugName? })` | `@angular/core` | `loader: ({params, abortSignal, previous}) => Promise<T>` or `stream` returning a signal |
| `rxResource({ params, stream, defaultValue? … })` | `@angular/core/rxjs-interop` | `stream: ({params}) => Observable<T>` |
| `httpResource<T>(() => url \| HttpResourceRequest \| undefined, { defaultValue?, parse?, equal?, injector? })` | `@angular/common/http` | goes through `HttpClient`, so interceptors and HttpTestingController apply |

`httpResource` also has `.text()`, `.blob()` and `.arrayBuffer()` variants. `HttpResourceRef` adds `headers()`,
`statusCode()` and `progress()`.

**v22 additions:**
- `params: ({ chain }) => chain(otherResource)`. Parameters can depend on another resource. If the upstream is
  loading, idle or errored, that status propagates downstream (`ResourceDependencyError` for errors).
- `id` option for SSR TransferState caching.
- `snapshot` signal and `resourceFromSnapshots()` (`@experimental`).

## What it replaces
- `toSignal(this.http.get(...))` combined with `switchMap` on a `toObservable(id)`, plus hand-written loading and
  error flags.
- `ngOnChanges` + `subscribe` + `takeUntilDestroyed` boilerplate.
- In the v19–v21 era, the same APIs were `@experimental`. v22 makes them stable.

## When and why
- Use it for **reads** that depend on signals (route id, filters). The request re-runs whenever `params` changes,
  and the previous request is cancelled through the `AbortSignal` or by unsubscribing.
- Templates get `status()`/`isLoading()`/`error()` without extra state.
- **Don't use it for mutations** (POST/PUT). The JSDoc warns that a new params value cancels the in-flight
  request, which could abort a write.

## Migration notes
- In v19, the option was named `request`. It is now `params`, and `loader` receives `{ params }`.
  rxResource's `loader` is now `stream`. (These v19/v20 names are from memory and were not re-checked here. The
  22.3 names are verified.)
- When upgrading to v22 you can drop the "experimental" caveats. The API shape matches late v21.

## Pitfalls
- **`value()` throws in the error state.** Guard it with `hasValue()` or check `status()` first.
- Returning `undefined` from `params` or the URL function means the resource goes `idle` and no request is made.
  Use this for "nothing selected yet" (tested).
- `reload()` puts the resource in `reloading` and **keeps the old value** (tested). A params change puts it in
  `loading`, and `value()` is the default (`undefined`).
- If an rxResource Observable completes without emitting, you get `NG0991`.
- Loading resources are `PendingTasks`, so `await fixture.whenStable()` waits for them. In tests, flush
  HttpTestingController first, or call `TestBed.tick()` to trigger the request.

## Interview Q&A
**Q1. httpResource or HttpClient.get?**
A. httpResource for signal-driven reads that should re-fetch reactively and expose state as signals. HttpClient for
imperative calls, mutations, and complex RxJS pipelines.

**Q2. What happens to an in-flight request when the params change?**
A. It is aborted (`abortSignal`, or unsubscribe for rx/http) and a new load starts. The status goes back to `loading`.

**Q3. How do you make resource B depend on resource A?**
A. In v22, use `params: ({ chain }) => chain(a)`. B waits until A is resolved and reflects A's loading, idle or
error state.

**Q4. Difference between `loading` and `reloading`?**
A. `loading` is caused by new params, and `value()` is the default. `reloading` is caused by `reload()` with the
same params, and the previous value stays visible.

**Q5. How do you test httpResource?**
A. Use `provideHttpClient()` + `provideHttpClientTesting()`, call `TestBed.tick()` so the effect issues the request,
then `http.expectOne(url).flush(body)` and `await fixture.whenStable()`.

**Q6. What does `set()` on a resource do?**
A. It writes the value locally and the status becomes `'local'`. This is useful for optimistic updates.

## POC code (`app/src/app/features/resources/`)

```ts
export class ResourcesDemo {
  private readonly http = inject(HttpClient);
  readonly userId = signal<number | undefined>(1);
  readonly query = signal('');

  readonly user = httpResource<User>(() => {
    const id = this.userId();
    return id === undefined ? undefined : `/api/users/${id}`;   // undefined => idle
  });

  readonly greeting = resource({
    params: ({ chain }) => chain(this.user),                        // v22 chaining
    loader: async ({ params: user }) => `Hello, ${user.name.split(' ')[0]}!`,
  });

  readonly users = rxResource({
    params: () => this.query(),
    stream: ({ params: q }) => this.http.get<User[]>(`/api/users?q=${encodeURIComponent(q)}`),
    defaultValue: [],
  });
}
```

In the running app, a mock backend (`core/mock-backend.interceptor.ts`, a functional `HttpInterceptorFn` with
400 ms latency) answers `/api/*`. In tests, HttpTestingController replaces it:

```ts
const fixture = TestBed.createComponent(ResourcesDemo);
TestBed.tick();
expect(fixture.componentInstance.user.status()).toBe('loading');
http.expectOne('/api/users/1').flush(USERS[0], { headers: { 'x-demo': 'yes' } });
http.expectOne('/api/users?q=').flush(USERS);
await settle(fixture);
expect(fixture.componentInstance.user.status()).toBe('resolved');
expect(fixture.componentInstance.user.statusCode()).toBe(200);
```

There are 6 tests: loading→resolved with headers and status code, 404→error with `hasValue()` false, undefined→idle
with no request, chain propagation (loading→resolved→idle), reload keeping the value, and rxResource defaultValue
with a re-query.
