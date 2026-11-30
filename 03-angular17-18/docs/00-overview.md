# 00 - Angular 17 & 18 at a glance

Angular 17 (Nov 2023) and 18 (May 2024) were the two releases where "modern Angular" took shape: new template
syntax, signal-based component APIs, a new build pipeline, and the first official step away from zone.js.

> All APIs below were checked against the typings in the POC's `node_modules` (Angular **18.2.14**, CLI **18.2.21**).
> "Status" means the status in that release, read from the JSDoc tags in `@angular/core/index.d.ts`
> (`@developerPreview`, `@experimental`, `@publicApi`) and the release notes. Several of these APIs became stable later (v19/v20);
> that is noted where relevant, but this POC does not verify anything beyond 18.2.

## Summary table

| Feature | Introduced | Status at introduction | Status in 18.2 | Replaces / improves | Doc |
|---|---|---|---|---|---|
| `@if` / `@else if` / `@else` | 17.0 | developer preview | **stable** (18.0) | `*ngIf` + `<ng-template #else>` | [01](01-control-flow.md) |
| `@for (...; track ...)` + `@empty` | 17.0 | developer preview | **stable** (18.0) | `*ngFor` + `trackBy` | [01](01-control-flow.md) |
| `@switch` / `@case` / `@default` | 17.0 | developer preview | **stable** (18.0) | `[ngSwitch]` / `*ngSwitchCase` | [01](01-control-flow.md) |
| `ng g @angular/core:control-flow` | 17.0 | migration schematic | available | manual rewrites | [01](01-control-flow.md) |
| `@defer` + `@placeholder` / `@loading` / `@error`, triggers, `prefetch` | 17.0 | developer preview | **stable** (18.0) | manual `loadComponent` / `ViewContainerRef.createComponent` lazy loading | [02](02-defer.md) |
| `DeferBlockBehavior` / `fixture.getDeferBlocks()` (testing) | 17.0 | developer preview | available | - | [02](02-defer.md) |
| `application` builder (esbuild + Vite dev server) default for new apps | 17.0 | stable (esbuild was preview in 16) | stable | webpack `browser` builder | [04](04-build-system.md) |
| Standalone by default in `ng new` | 17.0 | stable | stable | NgModule-based scaffolding | [04](04-build-system.md) |
| `input()` / `input.required()` | 17.1 | developer preview | developer preview (stable in 19) | `@Input()` | [03](03-signal-inputs-model-output-queries.md) |
| `model()` | 17.2 | developer preview | developer preview (stable in 19) | `@Input() x` + `@Output() xChange` | [03](03-signal-inputs-model-output-queries.md) |
| `viewChild()` / `viewChildren()` / `contentChild()` / `contentChildren()` | 17.2 | developer preview (`viewChild`/`contentChild` carry `@developerPreview` in the typings; the `*Children` functions have no JSDoc tag) | developer preview (stable in 19) | `@ViewChild` / `@ContentChild` ... | [03](03-signal-inputs-model-output-queries.md) |
| `output()` + `outputFromObservable()` / `outputToObservable()` | 17.3 | developer preview | developer preview (stable in 19) | `@Output() = new EventEmitter()` | [03](03-signal-inputs-model-output-queries.md) |
| `afterRender()` / `afterNextRender()` | 17.0 | developer preview | developer preview | `ngAfterViewInit` + `isPlatformBrowser` checks | (overview only) |
| Router `withViewTransitions()` | 17.0 | developer preview | developer preview | - | (overview only) |
| `provideExperimentalZonelessChangeDetection()` | 18.0 | **experimental** | experimental (dev preview in 20.0, stable as `provideZonelessChangeDetection` in 20.2) | zone.js | [05](05-zoneless.md) |
| `<ng-content>` fallback content | 18.0 | stable | stable | wrapper + `:empty` CSS / `@ContentChild` checks | [06](06-v18-misc.md) |
| `redirectTo` as a function | 18.0 | stable | stable | guard that returns a `UrlTree` | [06](06-v18-misc.md) |
| `AbstractControl.events` (unified form events) | 18.0 | stable | stable | `valueChanges` + `statusChanges` (no touched/pristine stream) | [06](06-v18-misc.md) |
| `@let` | 18.1 | developer preview | developer preview (stable in 19) | `*ngIf="x as y"` hacks, repeated pipes | [06](06-v18-misc.md) |
| `withEventReplay()` (hydration) | 18.0 | developer preview | developer preview (stable in 19) | lost clicks before hydration | [06](06-v18-misc.md) |
| `HostAttributeToken`, `provideExperimentalCheckNoChangesForDebug` | 18.0 | stable / experimental | - | `@Attribute()` / - | (overview only) |

## Version requirements (verified in the container)

| | Angular 17 | Angular 18 (this POC: 18.2.14) |
|---|---|---|
| Node | `^18.13 \|\| ^20.9` (release notes, not verified here) | `^18.19.1 \|\| ^20.11.1 \|\| >=22.0.0` (engines of @angular/core 18.2.14; POC runs 20.20.2) |
| TypeScript | 5.2 - 5.4 (release notes) | `>=5.4 <5.6` (peerDeps of compiler-cli; POC: 5.5.4) |
| zone.js | 0.14 | 0.14 (POC removes it from the app bundle) |

## How the POC maps to topics

| Route | Demonstrates |
|---|---|
| `/control-flow` | `@if`, `@for`/`@empty`/`track`, `@switch`; v16 `*ngIf/*ngFor/ngSwitch` component next to the **actual output** of the control-flow migration |
| `/defer` | `@defer` with `on interaction`, `on idle`, `on timer`, `when`, `on viewport`, `prefetch`, all sub-blocks |
| `/signals` | `input`, `input.required`, transforms, aliases, `model`, `output`, `viewChild(.required)`, `viewChildren`, `contentChild(ren)`; v16 decorator component for comparison |
| `/zoneless` | Signal vs plain field vs `markForCheck()` in an app that has no zone.js at all |
| `/v18-misc` | `ng-content` fallback, `form.events`, `@let` |
| `/old-signals?tab=queries` | `redirectTo` function (lands on `/signals?tab=queries`) |

## Top interview one-liners

- **"What's the biggest change in 17?"** New block template syntax (`@if/@for/@switch/@defer`) built into the compiler - no `CommonModule`, better type narrowing, mandatory `track`, faster runtime - plus esbuild/Vite as the default build.
- **"What's the biggest change in 18?"** Experimental zoneless change detection, and control flow / `@defer` graduating to stable.
- **"Are signal inputs stable in 18?"** No - `input()`, `model()`, `output()` and signal queries are developer preview through 18.x (stable in 19).
- **"Is zoneless production-ready in 18?"** No - it is `@experimental` in 18 (`provideExperimentalZonelessChangeDetection`).
- **"Do I need to migrate templates?"** No - `*ngIf`/`*ngFor` still work in 17/18; the `@angular/core:control-flow` schematic automates it when you choose to.
