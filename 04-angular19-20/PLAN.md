# PLAN - Angular 19 & 20 "What's new" POC

## Scope
Interview-prep material on the Angular 19 and Angular 20 releases:
- Topic-wise markdown docs (explanation first, then code from the working POC).
- One Angular 20.x app (latest 20.x at scaffold time) that demonstrates v19 and v20 features.
- Everything installed, built and tested inside a Docker container (`node:22-bookworm`;
  Angular 20 supports Node `^20.19 || ^22.12 || ^24`).
- Every API mentioned is verified against the installed `node_modules/@angular/*` typings
  (`.d.ts`) before being documented. Stability tags (`@experimental`, `@developerPreview`,
  `@deprecated`) are taken from the typings of the installed v20 packages; v19 status is
  taken from release notes / changelog knowledge and marked as such.

## Folder layout
```
04-angular19-20/
  PLAN.md  README.md  VALIDATION.md
  Dockerfile  docker-compose.yml  .dockerignore
  docs/            00..07 topic docs
  app/             Angular CLI 20 workspace (scaffolded in container, SSR enabled)
    src/app/
      app.ts app.html app.config.ts app.config.server.ts app.routes.ts app.routes.server.ts
      features/
        linked-signal/   resource/   http-resource/   zoneless/
        hydration/       template-syntax/   effects/   control-flow/
      data/            fake backend interceptor + models
    public/api/*.json  static mock data
```

## Docs
| File | Topic |
|---|---|
| 00-overview.md | table of v19 & v20 changes with version introduced + stability at v19/v20 |
| 01-linked-signal.md | `linkedSignal` |
| 02-resource-httpresource.md | `resource`, `rxResource`, `httpResource` |
| 03-zoneless.md | `provideZonelessChangeDetection` (v20) / `provideExperimentalZonelessChangeDetection` (v18/19) |
| 04-hydration-and-render-modes.md | incremental hydration, `withIncrementalHydration`, `ServerRoute`, `RenderMode` |
| 05-standalone-default-and-style-guide.md | standalone default, new file naming, HMR, host binding type-checking |
| 06-template-syntax-and-deprecations.md | `@let`, template literals, `**`, `in`, `void`, `typeof`, `*ngIf`/`*ngFor` deprecation + migration |
| 07-effect-changes.md | effect timing changes (v19), stable in v20, `afterRenderEffect`, `toSignal` |

## POC routes (one per feature group)
| Route | Component | Features |
|---|---|---|
| `/linked-signal` | LinkedSignalDemo | `linkedSignal` shorthand + `{source, computation}` with previous |
| `/resource` | ResourceDemo | `resource()` (params/loader, abortSignal), `rxResource()` (params/stream), reload, error |
| `/http-resource` | HttpResourceDemo | `httpResource()` against `public/api/*.json` / fake interceptor |
| `/zoneless` | ZonelessDemo | signal + event + setTimeout updates in a zoneless app |
| `/hydration` | HydrationDemo | `@defer (on viewport; hydrate on interaction)` etc. |
| `/template-syntax` | TemplateSyntaxDemo | `@let`, template literals, `**`, `in`, `void`, `typeof` |
| `/effects` | EffectsDemo | `effect()`, `afterRenderEffect()`, `toSignal`, cleanup |
| `/control-flow` | ControlFlowDemo | `@if/@for/@switch` vs legacy `*ngIf/*ngFor` side-by-side |

## Test plan (Karma + Jasmine, ChromeHeadless --no-sandbox, zoneless TestBed)
| Spec | Feature verified |
|---|---|
| linked-signal.spec.ts | reset on source change, manual override, previous value preservation |
| resource.spec.ts | `resource()` loading -> resolved -> error; reload on param change; `rxResource` |
| http-resource.spec.ts | `httpResource` with `HttpTestingController` (value, error, param change) |
| zoneless.spec.ts | component updates with `provideZonelessChangeDetection` + `await fixture.whenStable()` |
| template-syntax.spec.ts | rendered output of template literal / `**` / `in` / `void` / `@let` |
| effects.spec.ts | effect runs, re-runs on change, cleanup, `TestBed.tick()` |
| control-flow.spec.ts | new & legacy control-flow render the same |
| app.spec.ts | shell renders nav for every route |

## Docker approach
- `Dockerfile`: `node:22-bookworm` + `chromium`; `CHROME_BIN=/usr/bin/chromium`; `npm ci`; `ng build`;
  `ng test --watch=false --browsers=ChromeHeadlessCI`.
- Development loop: bind-mount `app/` and use a named volume for `/app/node_modules`.
- Optional `docker compose run --rm test|build` and `serve` on port 4204.
