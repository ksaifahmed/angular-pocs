# PLAN — Angular 17 & 18 "What's new" POC

## Scope
Interview-prep docs + one Angular **18.2.x** app (standalone, routing, SCSS, no SSR) that demonstrates
Angular 17 and 18 features. Everything is built and tested **inside Docker** (`node:20-bookworm`;
Angular 18 supports Node `^18.19.1 || ^20.11.1 || ^22.0.0`).

Every API mentioned is verified against the installed `@angular/*` typings (`node_modules/@angular/core/index.d.ts`, etc.).

## Folder layout
```
03-angular17-18/
  PLAN.md  README.md  VALIDATION.md
  Dockerfile  docker-compose.yml  .dockerignore
  docs/        00..06 markdown topic files
  app/         Angular 18 CLI workspace (scaffolded in container)
    src/app/features/<feature>/...  one standalone component per route
```

## Docs
| File | Topic |
|---|---|
| 00-overview.md | v17 vs v18 summary table, versions, stability |
| 01-control-flow.md | @if/@else, @for track/@empty, @switch, control-flow migration (before/after) |
| 02-defer.md | @defer triggers, prefetch, sub-blocks, testing with DeferBlockBehavior.Manual |
| 03-signal-inputs-model-output-queries.md | input(), input.required(), model(), output(), viewChild/viewChildren/contentChild |
| 04-build-system.md | application builder (Vite + esbuild), standalone default, migration |
| 05-zoneless.md | provideExperimentalZonelessChangeDetection, what breaks without zone.js |
| 06-v18-misc.md | ng-content fallback, redirectTo fn, control.events, @let, event replay |

## POC routes (one per feature group)
| Route | Component | Features |
|---|---|---|
| `/control-flow` | ControlFlowComponent (+ LegacyControlFlowComponent) | @if/@else if/@else, @for track/$index/$count/@empty, @switch; v16 `*ngIf/*ngFor/ngSwitch` side-by-side |
| `/defer` | DeferDemoComponent + HeavyChartComponent | @defer on viewport/idle/interaction/timer, prefetch, @placeholder(minimum)/@loading(after,minimum)/@error |
| `/signals` | SignalsDemoComponent, CounterComponent, RatingComponent, PanelComponent | input/input.required/transform/alias, model two-way, output, viewChild/viewChildren/contentChild |
| `/zoneless` | ZonelessCounterComponent | signals + setInterval/fetch-like async updating view without zone |
| `/v18-misc` | V18MiscComponent, CardComponent | ng-content fallback, control.events, @let |
| `/old-path` etc. | redirectTo function | `redirectTo: ({queryParams}) => ...` |

App-level: `app.config.ts` uses `provideExperimentalZonelessChangeDetection()` (zone.js removed from polyfills)
so the whole app proves zoneless works with signals. (Deviation acceptable if a feature needs zone.)

## Test plan (Jasmine/Karma, ChromeHeadless --no-sandbox in container)
| Spec | Feature |
|---|---|
| control-flow.component.spec.ts | @if/@else branches, @for rendering + @empty, track identity (DOM nodes reused), @switch cases |
| defer-demo.component.spec.ts | DeferBlockBehavior.Manual + getDeferBlocks(): Placeholder → Loading → Complete (+ Error state) |
| counter/rating/signals specs | input via setInput, input.required error, model two-way, output emission via subscribe |
| signal-queries spec | viewChild/viewChildren/contentChild values update |
| zoneless.component.spec.ts | TestBed with provideExperimentalZonelessChangeDetection, `await fixture.whenStable()` |
| app.routes.spec.ts | redirectTo function via RouterTestingHarness / Router.navigateByUrl |
| v18-misc.component.spec.ts | control.events (ValueChangeEvent, StatusChangeEvent, TouchedChangeEvent, PristineChangeEvent), ng-content fallback, @let |
| app.component.spec.ts | shell renders nav |

## Docker approach
- `Dockerfile` multi-stage: `deps` (npm ci), `build` (ng build), `test` (chromium + ng test --watch=false --browsers=ChromeHeadlessCI).
- Dev loop: `docker run --rm -v <app>:/app -v ng18_node_modules:/app/node_modules node:20-bookworm ...` (named volume for node_modules).
- `docker-compose.yml`: `serve` (port 4203), `test`, `build` services.
