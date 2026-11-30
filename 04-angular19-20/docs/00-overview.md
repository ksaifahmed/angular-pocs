# 00 - Overview: What is new in Angular 19 and Angular 20

Angular 19 shipped in November 2024 and Angular 20 in May 2025. The POC in `../app` runs on
**Angular 20.3.x** (exact versions are in `../VALIDATION.md`).

## How the stability labels were checked

- **At v20:** read from the JSDoc tags in the installed `@angular/*@20.3` typings
  (`@publicApi 20.0` = stable since 20.0, `@experimental`, `@developerPreview`, `@deprecated 20.0`).
  The grep script that did this is quoted in `../VALIDATION.md`.
- **At v19:** taken from the Angular 19 release notes and changelog. No v19 packages are
  installed here, so these labels were not checked against typings (they are listed as
  unverified in VALIDATION.md).

Angular has three stability levels:
- **experimental**: may change or disappear in any release.
- **developer preview**: the API is close to final but can still change outside semver.
- **stable**: covered by semver and deprecation rules.

## Change table

| Feature | Introduced | Status at v19 | Status at v20 (from typings) | Doc |
|---|---|---|---|---|
| `standalone: true` is the default | 19.0 | stable | stable | [05](05-standalone-default-and-style-guide.md) |
| `strictStandalone` compiler option | 19.0 | stable | stable | [05](05-standalone-default-and-style-guide.md) |
| `linkedSignal()` | 19.0 | experimental, later developer preview | **stable** (`@publicApi 20.0`) | [01](01-linked-signal.md) |
| `resource()` | 19.0 | experimental | **experimental** (`@experimental 19.0`); `request` renamed to `params` | [02](02-resource-httpresource.md) |
| `rxResource()` | 19.0 | experimental | **experimental**; `loader` renamed to `stream` | [02](02-resource-httpresource.md) |
| `httpResource()` | 19.2 | experimental | **experimental** (`@experimental 19.2`) | [02](02-resource-httpresource.md) |
| `ResourceStatus` | 19.0 (enum) | experimental | string union `'idle' \| 'loading' \| 'reloading' \| 'resolved' \| 'error' \| 'local'` | [02](02-resource-httpresource.md) |
| Incremental hydration (`@defer (hydrate on ...)`, `withIncrementalHydration()`) | 19.0 | developer preview | **stable** (`@publicApi 20.0`) | [04](04-hydration-and-render-modes.md) |
| Event replay (`withEventReplay()`) | 18.0 | stable (19.0) | stable | [04](04-hydration-and-render-modes.md) |
| Route-level render modes (`ServerRoute`, `RenderMode`, `provideServerRendering(withRoutes())`) | 19.0 | developer preview | stable (the `@angular/ssr` typings carry no tag) | [04](04-hydration-and-render-modes.md) |
| HMR for styles | 19.0 | on by default | on by default | [05](05-standalone-default-and-style-guide.md) |
| HMR for templates | 19.0 | opt-in (`NG_HMR_TEMPLATES=1`), on by default from 19.1 | on by default | [05](05-standalone-default-and-style-guide.md) |
| New `effect()` timing (component effects run during change detection) | 19.0 | developer preview | **stable** (`@publicApi 20.0`) | [07](07-effect-changes.md) |
| `allowSignalWrites` | (17) | deprecated, no-op | `@deprecated` | [07](07-effect-changes.md) |
| `afterRenderEffect()` | 19.0 | experimental | stable (`@publicApi`) | [07](07-effect-changes.md) |
| `afterRender()` renamed to `afterEveryRender()` | 20.0 | n/a | stable (`@publicApi 20.0`); the old name is gone from the typings | [07](07-effect-changes.md) |
| `toSignal()` / `toObservable()` | 16 | developer preview | stable (`toObservable` is `@publicApi 20.0`) | [07](07-effect-changes.md) |
| `pendingUntilEvent()` | 19.0 | experimental | `@developerPreview 20.0` | [04](04-hydration-and-render-modes.md) |
| `TestBed.tick()` replaces `TestBed.flushEffects()` | 20.0 | n/a | `tick` is `@publicApi 20.0`; `flushEffects` is `@deprecated` | [07](07-effect-changes.md) |
| `@let` | 18.1 | stable | stable | [06](06-template-syntax-and-deprecations.md) |
| `typeof` in templates | 19.0 | stable | stable | [06](06-template-syntax-and-deprecations.md) |
| Untagged template literals in templates | 19.2 | stable | stable | [06](06-template-syntax-and-deprecations.md) |
| `**`, `in`, `void`, tagged template literals in templates | 20.0 | n/a | stable (compiled and tested in the POC) | [06](06-template-syntax-and-deprecations.md) |
| Zoneless (`provideExperimentalZonelessChangeDetection`) | 18.0 | experimental | removed from the 20.3 typings | [03](03-zoneless.md) |
| Zoneless (`provideZonelessChangeDetection`) | 20.0 | n/a | developer preview in 20.0, **stable since 20.2** (`@publicApi 20.2`) | [03](03-zoneless.md) |
| `*ngIf` / `*ngFor` / `*ngSwitch` (`NgIf`, `NgForOf`, `NgSwitch`) | 2.0 | stable | **`@deprecated 20.0`**; use `@if/@for/@switch` | [06](06-template-syntax-and-deprecations.md) |
| New style guide: CLI generates `user.ts` / `User`, not `user.component.ts` / `UserComponent` | 20.0 | n/a | default for new projects | [05](05-standalone-default-and-style-guide.md) |
| Host binding type checking (`typeCheckHostBindings`) | 20.0 | n/a | public compiler option; `true` in new CLI projects | [05](05-standalone-default-and-style-guide.md) |
| `provideBrowserGlobalErrorListeners()` | 20.0 | n/a | added to new CLI projects | [03](03-zoneless.md) |
| `inputBinding()` / `outputBinding()` / `twoWayBinding()` for `createComponent` | 20.0 | n/a | exported from `@angular/core` | - |

## Node / TypeScript support (from the installed package.json files)

- Angular 20.3: Node `^20.19.0 || ^22.12.0 || >=24.0.0`. The POC runs on `node:22-bookworm`.
- TypeScript: the CLI scaffold installs `~5.9.2`.

## Interview Q&A

**Q1. What are the two or three most important changes in Angular 19 and 20?**
In v19, components are standalone by default, the reactive primitives `linkedSignal` and `resource` arrived,
and incremental hydration appeared for SSR apps. In v20, most of the signal APIs became stable
(`effect`, `linkedSignal`, `toSignal`, `toObservable`, `afterRenderEffect`), zoneless change detection
became developer preview (stable in 20.2), incremental hydration became stable, and the
structural directives were deprecated in favour of the built-in control flow.

**Q2. Which signal APIs are still not stable in v20?**
`resource`, `rxResource` and `httpResource` are still `@experimental` in 20.3. `pendingUntilEvent` is
developer preview. Everything else in the basic signal toolbox is stable.

**Q3. How do you upgrade from 18 to 20?**
One major at a time: `ng update @angular/core@19 @angular/cli@19`, then the same with `@20`. The v19
migration adds `standalone: false` to NgModule declarations. The v20 update renames APIs such as
`afterRender` to `afterEveryRender` and offers optional migrations (control flow, `inject()`,
signal inputs/queries, self-closing tags). Also check that Node is at least 20.19 and TypeScript at least 5.8.

**Q4. Does "deprecated" mean `*ngIf` stops working in v20?**
No. It still works in 20.x. Deprecation means it may be removed in a future major release, and
you get IDE strikethrough and deprecation warnings. `ng generate @angular/core:control-flow` migrates it automatically.

**Q5. What does "developer preview" mean for zoneless in 20.0, and why does it matter that it became stable in 20.2?**
In developer preview the API can change outside semver, so teams were cautious about shipping it. Once
`provideZonelessChangeDetection` was marked `@publicApi 20.2` it is covered by semver, and it is a
reasonable default for new apps.
