# 08: Router: RouterLink `browserUrl` (v22) and `isActive()` (v21.1)

## What it is
### `browserUrl` input on RouterLink
`RouterLink.browserUrl: InputSignal<string | UrlTree | undefined>`. It is passed to `navigateByUrl` as
`NavigationBehaviorOptions.browserUrl`. The router **activates the routerLink target**, but the address bar and
history entry show `browserUrl`. Programmatically,
`router.navigateByUrl(url, { browserUrl })` and `RedirectCommand(url, { browserUrl })` already existed. v22 adds it
to the template directive.

```html
<a [routerLink]="['/router/users', 2]" browserUrl="/router/me">My profile</a>
```

### `isActive()` function
```ts
declare function isActive(url: string | UrlTree, router: Router,
                          matchOptions?: Partial<IsActiveMatchOptions>): Signal<boolean>;   // @publicApi 21.1
```
Defaults: `paths: 'subset'`, `queryParams: 'subset'`, `matrixParams: 'ignored'`, `fragment: 'ignored'`.
It returns a computed signal that updates with router state.

### Related v22 router changes (from typings and the articles)
- `withComponentInputBinding()` options: `{ queryParams?: boolean; unmatchedInputBehavior?: 'alwaysUndefined' | 'undefinedIfStale' }` (verified in the d.ts).
- `paramsInheritanceStrategy` default becomes `'always'` (articles). Restore the old behaviour with
  `withRouterConfig({ paramsInheritanceStrategy: 'emptyOnly' })`.
- `canMatch` guards get a third parameter, `currentSnapshot`. The `can-match-snapshot-required` migration handles
  it (verified in `migrations.json`).

## What it replaces
- `browserUrl`: hand-written `(click)` handlers calling `router.navigateByUrl(x, { browserUrl })`, or
  `Location.replaceState` hacks.
- `isActive()`: `router.isActive(url, exactBoolean)` (deprecated overloads), `RouterLinkActive` used only to read
  state, or `router.events` + `filter(NavigationEnd)` + `map`.

## When and why
- `browserUrl`: show a friendly or stable URL (e.g. `/me`) while routing to the real resource (`/users/42`), or keep
  an error or interstitial page without changing the visible URL.
- `isActive()`: derive UI state such as nav highlighting, breadcrumbs or tab state as a signal in a component or
  service, with no subscriptions.

## Pitfalls
- With `browserUrl`, the **href attribute still shows the real target** (tested: `href="/router/users/2"`). A
  middle-click or "open in new tab" opens the real URL, and a page reload loads the browserUrl. Make sure
  `browserUrl` is routable (the POC redirects `/router/me` to `users/2`).
- `isActive` must be called in an injection context **or** given a router. It does take `router` explicitly, but it
  creates a `computed`, so call it from a field initializer or `runInInjectionContext`.
- `'subset'` is the default, so `/users` is active for `/users/3`. Pass `{ paths: 'exact' }` when you need exact
  matching.

## Interview Q&A
**Q1. What does `browserUrl` on a routerLink do?**
A. It navigates to the link's target route but writes a different URL into the address bar and history.

**Q2. Which URL does a page refresh load after a `browserUrl` navigation?**
A. The browser URL, so it must resolve to something sensible (a redirect or a real route).

**Q3. How do you get a reactive "is this route active" value without RouterLinkActive?**
A. `readonly active = isActive('/users', inject(Router), { paths: 'exact' })` returns a `Signal<boolean>`.

**Q4. What are the default match options of `isActive()`?**
A. paths `subset`, queryParams `subset`, matrixParams `ignored`, fragment `ignored`.

**Q5. How do you test a browserUrl navigation?**
A. Use `RouterTestingHarness` + `provideLocationMocks()`. Click the link, then assert that `router.url` is the
real route and `Location.path()` is the browser URL.

## POC code (`app/src/app/features/router/`)

```ts
export class RouterDemo {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  readonly anyUserActive = isActive('/router/users', this.router);
  readonly user1Active = isActive('/router/users/1', this.router, { paths: 'exact' });
  readonly maskedUrl = signal('/router/me');
  …
}
```
```html
<a id="link-masked" [routerLink]="['/router/users', 2]" [browserUrl]="maskedUrl()">…</a>
```
```ts
it('router state is /router/users/2, address bar shows /router/me', async () => {
  await harness.navigateByUrl('/router/users/1');
  const link = el('#link-masked') as HTMLAnchorElement;
  expect(link.getAttribute('href')).toBe('/router/users/2');
  link.click();
  await harness.fixture.whenStable();
  expect(TestBed.inject(Router).url).toBe('/router/users/2');
  expect(TestBed.inject(Location).path()).toBe('/router/me');
});
```

There are 4 tests: signal input binding from route params, isActive subset vs exact across navigations, browserUrl
masking, and deep-link redirect.
