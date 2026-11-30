# 04 - Incremental hydration and route-level render modes

| Feature | Introduced | Status at v19 | Status at v20 |
|---|---|---|---|
| Incremental hydration: `@defer (hydrate on ...)` + `withIncrementalHydration()` | 19.0 | developer preview | **stable** (`withIncrementalHydration` is `@publicApi 20.0`) |
| Event replay `withEventReplay()` | 18.0 | stable since 19.0 | stable; enabled automatically by `withIncrementalHydration()` |
| Route-level render modes: `ServerRoute`, `RenderMode`, `provideServerRendering(withRoutes(...))` | 19.0 | developer preview | stable (per the v20 release notes; `@angular/ssr` typings carry no stability tag) |
| `provideServerRendering` moved from `@angular/platform-server` to `@angular/ssr` with features `withRoutes()`, `withAppShell()` | 20.0 | (v19 used `provideServerRoutesConfig`, per the v19 docs; it is no longer in the 20.3 typings) | current API |

POC: **the app is SSR-enabled** (`ng new ... --ssr`) and uses both features:
- `app.config.ts`: `provideClientHydration(withEventReplay(), withIncrementalHydration())`
- `app.config.server.ts`: `provideServerRendering(withRoutes(serverRoutes))`
- `app.routes.server.ts`: one render mode per route
- `features/hydration/hydration-demo.ts`: four `@defer` blocks with different hydrate triggers (route `/hydration`, prerendered)

## Incremental hydration

### What it is

With classic hydration (v16+), the browser downloads all JS for the page and hydrates the
whole component tree at once. With **incremental hydration**, a `@defer` block that was rendered on the
server stays **dehydrated**: its HTML is visible and interactive-looking, but its JS chunk is not loaded
until a *hydrate trigger* fires. Clicks on dehydrated content are recorded and replayed after hydration
(event replay).

```html
@defer (on viewport; hydrate on interaction) {
  <app-heavy-widget title="hydrate on interaction" />
} @placeholder {
  <p>placeholder (only used for client-side rendering)</p>
}

@defer (hydrate never) {
  <div>Static footer - server HTML kept, never hydrated (no JS shipped).</div>
}
```

Hydrate triggers: `hydrate on idle | viewport | interaction | hover | immediate | timer(...)`,
`hydrate when <expr>`, and `hydrate never`.

- The regular `on ...` triggers still apply when the block is rendered **on the client**, for example
  after a client-side navigation, or for a Client render-mode route.
- `@placeholder` is **not** shown for server-rendered blocks with hydrate triggers. The server renders the
  main content.

### What it replaces

Full-page hydration with `provideClientHydration()` (v16/17), and the older "destructive" re-render of
SSR content before v16. It also replaces hand-rolled lazy loading of below-the-fold widgets in SSR apps.

### When and why to use it

Large SSR or prerendered pages with heavy interactive islands such as comments, carousels, chat widgets and
footers. It improves Time-to-Interactive, INP and JS payload, and you keep the SEO and LCP benefit of server HTML.

### Proof from the POC build

`ng build` in the container prerendered `/hydration`. The emitted
`dist/app/browser/hydration/index.html` contains:
- `ngb="d0" | "d1" | "d2"` markers on the dehydrated defer blocks,
- `jsaction="click:;"` attributes (event-replay contract),
- the `__nghData__` hydration state in `<script id="ng-state">`, with `"di":"d0"` style entries that link each block
  to its defer-block info.

### Pitfalls

- Incremental hydration needs **SSR or prerendering plus hydration**. Without server HTML, the blocks behave like normal `@defer`.
- If you forget `withIncrementalHydration()`, Angular warns at runtime with `NG0508` ("some `@defer` blocks use
  `hydrate` triggers, but incremental hydration was not enabled"). The POC's first test run logged this warning.
  After adding the provider in `hydration-demo.spec.ts`, Angular logs `NG0505` instead ("hydration was requested ...
  but there was no serialized information"). That is expected in a unit test, which has no server state.
- Code that touches `window` or `document` must be browser-only (`afterNextRender`, `isPlatformBrowser`).
- Hydration mismatches (DOM changed between server and client) produce `NG0500`-series errors. Do not manipulate the DOM directly.
- Nested blocks hydrate top-down: hydrating a child also hydrates its dehydrated parents.

## Route-level render modes

### What it is

`app.routes.server.ts` maps route paths to a render mode:

```ts
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },              // SSG at build time
  { path: 'hydration', renderMode: RenderMode.Prerender },
  { path: 'http-resource', renderMode: RenderMode.Server },    // SSR per request
  { path: 'zoneless', renderMode: RenderMode.Client },         // CSR only (index.csr.html)
  { path: 'effects', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
```

It is registered in `app.config.server.ts`:

```ts
const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes))],
};
```

`RenderMode` (from the 20.3 typings): `Server = 0`, `Client = 1`, `Prerender = 2`.
Extra options exist per mode, all present in the typings:
- Prerender with params: `getPrerenderParams: () => Promise<Record<string,string>[]>` and `fallback: PrerenderFallback`.
- Server: `status` and `headers` (for example, a 404 page with `status: 404`).

POC build result: "Prerendered 7 static routes". `/http-resource` (Server), `/zoneless` and `/effects`
(Client) were correctly *not* prerendered (see `dist/app/prerendered-routes.json`).

### What it replaces

Before v19 you had all-or-nothing choices: SSR for everything, or `prerender` with a routes file, plus
manual Express logic to skip SSR for some paths.

### Pitfalls

- Prerendered routes run your components **at build time**. HTTP calls must work there. The POC uses an
  interceptor-based fake backend, so it does. A relative URL to a real API would fail.
- A route with params and `RenderMode.Prerender` needs `getPrerenderParams`, or the build fails.
- `Client` routes still get the server bundle for other routes, but serve `index.csr.html`, so there is no SEO for them.
- The `'**'` entry is required as a catch-all. The CLI scaffolds it.

## Interview Q&A

**Q1. What is the difference between `@defer (on viewport)` and `@defer (hydrate on viewport)`?**
`on` controls when a block is *rendered and loaded* during client-side rendering. `hydrate on` controls when
already server-rendered HTML gets its JS *downloaded and hydrated*. A block can have both.

**Q2. What happens to a click on a not-yet-hydrated button?**
Event replay (on automatically with incremental hydration) captures it via `jsaction` attributes. The click
then triggers hydration of the enclosing block and is replayed on the hydrated component.

**Q3. When would you use `hydrate never`?**
For static server-rendered content that never needs interactivity, such as footers or legal text. No JS is
downloaded for that block's dependencies.

**Q4. How do you make one route SSR, another static, and another client-only?**
Use `ServerRoute[]` with `RenderMode.Server`, `Prerender` or `Client`, and register it with
`provideServerRendering(withRoutes(serverRoutes))` in the server config.

**Q5. How do you prerender `/product/:id`?**
Use `{ path: 'product/:id', renderMode: RenderMode.Prerender, getPrerenderParams: async () => [{ id: '1' }, ...] }`,
optionally with `fallback: PrerenderFallback.Server` or `.Client` for ids that were not prerendered.

**Q6. Status at v20?**
Incremental hydration and route-level render modes are both stable in v20. Both were developer preview in v19.
