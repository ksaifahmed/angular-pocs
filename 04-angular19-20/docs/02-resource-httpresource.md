# 02 - `resource()`, `rxResource()`, `httpResource()`

| API | Package | Introduced | Status at v19 | Status at v20 (typings) |
|---|---|---|---|---|
| `resource()` | `@angular/core` | 19.0 | experimental | **experimental** (`@experimental 19.0`) |
| `rxResource()` | `@angular/core/rxjs-interop` | 19.0 | experimental | **experimental** |
| `httpResource()` | `@angular/common/http` | 19.2 | experimental | **experimental** (`@experimental 19.2`) |

POC: `app/src/app/features/resource/*`, `app/src/app/features/http-resource/*`, routes `/resource` and `/http-resource`.
Mock backend: `app/src/app/data/fake-backend.ts`, an interceptor serving `/api/users[/:id[/posts]]` with 400 ms latency and 404s.

## What it is

A **resource** brings async data into the signal graph. You give it:
- `params`: a reactive function. Whenever its value changes, the loader runs again.
- `loader` (Promise) or `stream` (Observable, for `rxResource`): fetches the value for those params.

You get back a `ResourceRef<T>` whose state is all signals:

| Member | Meaning |
|---|---|
| `value()` | the current value (`undefined` or `defaultValue` while loading). **Throws in `error` state** (v20) |
| `hasValue()` | type guard; `true` when a value is available |
| `status()` | `'idle' \| 'loading' \| 'reloading' \| 'resolved' \| 'error' \| 'local'` (string union in v20) |
| `error()` | the error, or `undefined` |
| `isLoading()` | `true` for `loading` and `reloading` |
| `reload()` | re-runs the loader with the same params; returns `false` if nothing was reloaded |
| `set()` / `update()` | overwrites the value locally; status becomes `'local'` |
| `asReadonly()`, `destroy()` | read-only view / stop the resource |

`httpResource` is a resource whose loader is an `HttpClient` request. Interceptors,
`HttpTestingController`, `withFetch()` and SSR transfer cache all apply. It also adds `headers()`,
`statusCode()` and `progress()` signals, and the `httpResource.text()`, `.blob()` and `.arrayBuffer()` variants.

## What it replaces

```ts
// before: manual plumbing
userId = input.required<number>();
user = toSignal(toObservable(this.userId).pipe(
  switchMap((id) => this.http.get<User>(`/api/users/${id}`)),
  catchError(...)));            // and separate loading/error flags...

// after
user = httpResource<User>(() => `/api/users/${this.userId()}`);
```

It replaces the `switchMap` + `toSignal` + hand-written `loading`/`error` signals pattern, and
`async` pipe chains for simple reads.

## v19 -> v20 API renames (important if you read older blog posts)

| v19.0 | v20 |
|---|---|
| `resource({ request, loader: ({ request, abortSignal }) => ... })` | `resource({ params, loader: ({ params, abortSignal }) => ... })` |
| `rxResource({ request, loader })` | `rxResource({ params, stream })` |
| `ResourceStatus.Loading` (enum) | `'loading'` (string union) |

The POC was compiled against 20.3 using `params`, `loader` and `stream`. These names were checked in
`BaseResourceOptions` and `RxResourceOptions` in the typings.

## When and why to use it

- Read-only fetches driven by signals: route params, filters, the selected id.
- Use `httpResource` when the data comes from HTTP, `resource` for any Promise API (`fetch`, IndexedDB,
  a service), and `rxResource` when you already have an Observable-returning service.
- **Do not** use resources for mutations (POST/PUT/DELETE). They are designed for reads: a params change
  aborts the previous request, which is wrong for writes. Call `HttpClient` directly for mutations.

## Pitfalls

1. **`value()` throws in error state (v20).** Even with `defaultValue`. Guard with `hasValue()`
   or `error()` in templates. The POC had exactly this bug: an `@for (p of posts.value())`
   blew up when the stream errored, and the test caught it (see `resource-demo.spec.ts`).
2. **Request functions returning `undefined` mean "idle".** No request is made and status is `'idle'`. This
   is how you express "do not fetch until the user typed something".
3. **Pending tasks.** A loading resource keeps the app "unstable" (it registers a `PendingTask`). That is
   good for SSR, because the server waits for data, but in tests `await fixture.whenStable()` never resolves
   while any resource is still loading. Settle every resource in the test (see the `postsMode` flag in the spec).
4. **The previous request is aborted** when params change. With `resource()`, wire `abortSignal` into your API
   (the POC's `UserApi.getUser` unsubscribes the HTTP call on abort). `httpResource` and `rxResource` cancel automatically.
5. `status()` is `'loading'` (not `'reloading'`) after a params change. `'reloading'` only happens via `reload()`.
6. Experimental: names changed between 19.0 and 20.0 and may change again.
7. The `httpResource` request function must only read signals. Calling `inject()` or `HttpClient` inside it is wrong.

## Code from the POC

### `resource()` + `rxResource()` (`resource-demo.ts`)

```ts
export class ResourceDemo {
  private readonly api = inject(UserApi);
  readonly userId = signal(1);

  readonly user = resource({
    params: () => ({ id: this.userId() }),
    loader: ({ params, abortSignal }) => this.api.getUser(params.id, abortSignal),
  });

  readonly posts = rxResource({
    params: () => this.userId(),
    stream: ({ params }) => this.api.getPosts$(params),
    defaultValue: [],
  });
}
```

```html
@if (user.hasValue()) {
  <p>{{ user.value().name }}</p>          <!-- narrowed: no undefined -->
} @else if (user.error()) {
  <p class="error">{{ errorMessage() }}</p>
} @else {
  <p>Loading...</p>
}
```

### `httpResource()` (`http-resource-demo.ts`)

```ts
export function parseUser(raw: unknown): User { /* validates, throws on bad payload */ }

readonly userId = signal(1);
readonly user = httpResource(() => `/api/users/${this.userId()}`, { parse: parseUser });

readonly query = signal('');
readonly search = httpResource<User[]>(
  () => (this.query() ? { url: '/api/users', method: 'GET', params: { q: this.query() } } : undefined),
  { defaultValue: [] },
);
```

### Testing with `HttpTestingController` (`http-resource-demo.spec.ts`)

```ts
TestBed.configureTestingModule({
  providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
});
const fixture = TestBed.createComponent(HttpResourceDemo);
TestBed.tick();                                   // lets the resource send its request
http.expectOne('/api/users/1').flush({ id: 1, name: 'Ada Lovelace', role: 'admin' });
await fixture.whenStable();
expect(cmp.user.status()).toBe('resolved');
expect(cmp.user.statusCode()).toBe(200);

// cancellation when the URL changes
const first = http.expectOne('/api/users/1');
cmp.userId.set(3); TestBed.tick();
expect(first.cancelled).toBeTrue();
```

### Testing `resource()` with a controllable fake (`resource-demo.spec.ts`)

```ts
TestBed.tick();
expect(cmp.user.status()).toBe('loading');
api.userCalls[0].d.reject(new Error('User 1 not found'));
await fixture.whenStable();
expect(cmp.user.status()).toBe('error');
expect(() => cmp.user.value()).toThrow();
```

## Interview Q&A

**Q1. What is the difference between `resource`, `rxResource` and `httpResource`?**
They share the same `ResourceRef` API. `resource` takes a Promise-based `loader`, `rxResource` takes an
Observable-based `stream`, and `httpResource` builds the request through `HttpClient`, so it works with
interceptors and `HttpTestingController`, and it adds `headers`, `statusCode` and `progress` signals.

**Q2. Should I use `httpResource` for a POST that saves a form?**
No. Resources are for reading data that is derived from state. A params change aborts in-flight work,
and the request runs when signals change, not when the user acts. Use `HttpClient.post` in an event handler.

**Q3. How do you avoid a request until a value exists?**
Return `undefined` from `params`, or from the `httpResource` request function. The resource stays `'idle'`.

**Q4. What changed in the resource API between v19 and v20?**
`request` became `params`, `rxResource`'s `loader` became `stream`, `ResourceStatus` became a string union, and
`value()` now throws when the resource is in error state. It is still experimental.

**Q5. How do resources interact with SSR?**
A loading resource is a pending task, so the server waits for it before serialising the page.
`httpResource` goes through `HttpClient`, so the HTTP transfer cache means the client does not refetch during hydration.

**Q6. How do you test a component that uses `httpResource`?**
Provide `provideHttpClient()` and `provideHttpClientTesting()`, call `TestBed.tick()` so the request is sent,
use `expectOne(...).flush(...)`, then `await fixture.whenStable()`. Finish with `http.verify()`.
