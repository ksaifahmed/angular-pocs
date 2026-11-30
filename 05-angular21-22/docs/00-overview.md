# 00 — Angular 21 & 22: overview

Checked against **Angular 22.3.0** (`npm view @angular/core dist-tags` → `latest: 22.3.0`, 2026-11-26), using the
`.d.ts` files that ship in the packages, the CLI's own output, and a working POC (`../app`). For each item,
**Status** is the JSDoc tag found in the installed typings (`@publicApi <ver>` means stable, plus
`@experimental` and so on). **POC** says whether the app runs it and a test passes.

## Version requirements (Angular 22.3.0)

| Thing | Requirement (verified) | Source |
|---|---|---|
| Node.js | `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0` | `npm view @angular/core@22 engines` |
| TypeScript | `>=6.0 <6.1` (the CLI scaffolds `~6.0.2`, 6.0.3 is installed) | `npm view @angular/compiler-cli@22.3 peerDependencies` |
| RxJS | `^6.5.3 \|\| ^7.4.0` (scaffold: `~7.8.0`) | core peerDependencies |
| zone.js | optional peer `~0.15 \|\| ~0.16`, **not installed** by `ng new` | generated package.json |
| Test runner | Vitest 5.1.2 + jsdom 31 (the CLI default) | generated package.json / angular.json |

## v21 changes

| Feature | What it is | Status in 22.3 | POC | Doc |
|---|---|---|---|---|
| Zoneless by default | `ng new` adds no zone.js and no `provideZoneChangeDetection`. Without a provider, change detection is zoneless | stable (`provideZonelessChangeDetection` is `@publicApi 20.2`, now implicit) | yes (`app.spec.ts`) | [01](01-zoneless.md) |
| Signal Forms | `@angular/forms/signals`: `form()`, `[formField]`, schema validators | experimental in v21, **stable in v22** (`@publicApi 22.0`) | yes | [02](02-signal-forms.md) |
| Vitest default runner | `@angular/build:unit-test` with `runner: "vitest"` by default. Karma is still a runner option | stable | yes (all tests run on Vitest) | [03](03-vitest.md) |
| Angular Aria | `@angular/aria/*`: headless, accessible tabs, listbox, menu, combobox, grid, tree, toolbar, accordion | dev preview in v21, **stable in v22** (no `@experimental`/`@developerPreview` tags in 22.3) | yes (tabs + listbox) | [04](04-aria.md) |
| Angular CLI MCP server | `ng mcp` with `--root`, `--read-only`, `--local-only` | present in CLI 22.3 | doc only (`ng mcp --help` checked) | [11](11-misc-v22.md) |
| `isActive()` function (router) | `isActive(url, router, matchOptions?) => Signal<boolean>` | `@publicApi 21.1` | yes | [08](08-router.md) |
| `@default never;` in `@switch` | Compile-time exhaustiveness check | stable | yes | [09](09-template-syntax.md) |

## v22 changes

| Feature | What it is | Status in 22.3 | POC | Doc |
|---|---|---|---|---|
| OnPush is the default | No `changeDetection` → OnPush. New `ChangeDetectionStrategy.Eager`; `Default` is a deprecated alias | stable | yes | [06](06-onpush-default.md) |
| `change-detection-eager` migration | `ng update` adds `ChangeDetectionStrategy.Eager` to components that set no strategy | — | doc (listed in `migrations.json`) | [06](06-onpush-default.md) |
| `@Service()` decorator | Shorter form of `@Injectable({providedIn:'root'})`. Options: `autoProvided`, `factory` | `@publicApi` | yes | [07](07-service-decorator.md) |
| `service-migration` schematic | `ng g @angular/core:service-migration` (converts `@Injectable` to `@Service`) | — | doc | [07](07-service-decorator.md) |
| Signal Forms stable | Plus `{ when }` config, `debounce`, `getError()`, `reloadValidation()`, `minDate/maxDate`, `submission` | `@publicApi 22.0` | yes | [02](02-signal-forms.md) |
| Angular Aria stable | — | stable | yes | [04](04-aria.md) |
| resource / rxResource / httpResource stable | Plus `chain()` in `params`, an `id` option for SSR TransferState, and `snapshot` | `@publicApi 22.0` | yes | [05](05-resources.md) |
| `debounced()` | `debounced(source, wait, opts?) => Resource<T>` | **`@experimental 22.0`** | yes | [10](10-injectasync-debounced.md) |
| `injectAsync()` | Lazily `import()` an auto-provided service. Options `{ prefetch: onIdle }` | `@publicApi 22.0` | yes | [10](10-injectasync-debounced.md) |
| RouterLink `browserUrl` input | Show a different URL in the address bar than the routed one | stable input | yes | [08](08-router.md) |
| Template: arrow functions | `items.filter((x) => x.ok)` in bindings and listeners (single-expression only) | stable | yes | [09](09-template-syntax.md) |
| Template: spread | `[...a, ...b]`, `{ ...obj, k: v }` | stable | yes | [09](09-template-syntax.md) |
| Template: `instanceof` | `@if (err instanceof ApiError)` | stable | yes | [09](09-template-syntax.md) |
| Template: comments inside tags | `/* … */` and `// …` between attributes | stable | yes | [09](09-template-syntax.md) |
| Template: `@boundary { } @error (let e = $error, r = $reset) { }` | Template error boundaries. Not in the articles I checked; **found in the 22.3 compiler** | stable (compiles with no flag) | yes | [09](09-template-syntax.md) |
| `strictTemplates` on by default | Migration `strict-templates-default` adds `strictTemplates:false` where it was unset | — | yes (scaffold tsconfig has no flag; the type errors seen while building came from strict checks) | [11](11-misc-v22.md) |
| Incremental hydration default | `withIncrementalHydration()` is `@deprecated`; `withNoIncrementalHydration()` added (`@publicApi 22.0`) | stable | doc only (POC has no SSR) | [11](11-misc-v22.md) |
| Fetch backend default | `withFetch()` is `@deprecated`; `withXhr()` opts out; `http-xhr-backend` migration | stable | indirectly (POC uses no `withFetch`) | [11](11-misc-v22.md) |
| `reportProgress` deprecated | Replaced by `reportUploadProgress` / `reportDownloadProgress` | — | doc | [11](11-misc-v22.md) |
| WebMCP | `declareExperimentalWebMcpTool`, `provideExperimentalWebMcpTools`, `provideExperimentalWebMcpForms` | `@experimental` | doc only | [11](11-misc-v22.md) |
| Security hardening | SSRF and sanitization fixes (from the articles) | — | **not verified** (no public API) | [11](11-misc-v22.md) |
| TypeScript 6 required | `>=6.0 <6.1` | — | yes | [11](11-misc-v22.md) |

## Where the articles and the shipped API disagree

The full table is in `../VALIDATION.md`. The main differences:

- Each source names WebMCP differently. The shipped names are `declareExperimentalWebMcpTool`, `provideExperimentalWebMcpTools` (plural) and `provideExperimentalWebMcpForms` (exported from **`@angular/forms/signals`**).
- `@Service({ factory })` exists. Even then, a constructor **with parameters** is rejected with `NG2028`.
- `@switch (sig().kind)` with `@default never;` does **not** narrow on a function call. Store the value with `@let` first.
- `@boundary/@error` and `@content` blocks exist in the 22.3 compiler but were missing from the v22.0 articles. I believe they arrived in 22.x minors.

## Doc index

1. [01-zoneless.md](01-zoneless.md)
2. [02-signal-forms.md](02-signal-forms.md)
3. [03-vitest.md](03-vitest.md)
4. [04-aria.md](04-aria.md)
5. [05-resources.md](05-resources.md)
6. [06-onpush-default.md](06-onpush-default.md)
7. [07-service-decorator.md](07-service-decorator.md)
8. [08-router.md](08-router.md)
9. [09-template-syntax.md](09-template-syntax.md)
10. [10-injectasync-debounced.md](10-injectasync-debounced.md)
11. [11-misc-v22.md](11-misc-v22.md): hydration, HTTP, strictTemplates, TS 6, MCP/WebMCP, security
12. [12-migration-16-to-22.md](12-migration-16-to-22.md)
