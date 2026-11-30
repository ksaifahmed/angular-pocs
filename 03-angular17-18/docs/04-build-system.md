# 04 - Build system: the `application` builder (esbuild + Vite) and standalone-by-default

| | |
|---|---|
| esbuild builder history | `browser-esbuild` developer preview in **16.0**; `application` builder **default for new projects in 17.0** |
| Dev server | Vite-based dev server for esbuild builders (17.0) |
| Standalone by default | `ng new` generates standalone components / `bootstrapApplication` since **17.0** |
| Angular 18 | `@angular/build` package introduced (18.0) holding the `application` / `dev-server` builders without webpack deps |
| POC | `app/angular.json`, `app/src/main.ts`, `app/src/app/app.config.ts` |

## What it is

The Angular CLI has two build pipelines:

| Builder | Bundler | Status |
|---|---|---|
| `@angular-devkit/build-angular:browser` | webpack | legacy (still supported in 17/18) |
| `@angular-devkit/build-angular:browser-esbuild` | esbuild, `browser`-compatible options | transitional (drop-in) |
| `@angular-devkit/build-angular:application` | **esbuild** (+ **Vite** for `ng serve`) | **default since 17** - also does SSR/prerender in the same build |
| `@angular/build:application` (18+) | same as above | same builder from the lighter `@angular/build` package |

The POC was scaffolded with `npx @angular/cli@18 new app ...` inside `node:20-bookworm`. Its `angular.json` (excerpt):

```json
"build": {
  "builder": "@angular-devkit/build-angular:application",
  "options": {
    "outputPath": "dist/app",
    "index": "src/index.html",
    "browser": "src/main.ts",
    "polyfills": [],
    "tsConfig": "tsconfig.app.json",
    "inlineStyleLanguage": "scss",
    "assets": [{ "glob": "**/*", "input": "public" }],
    "styles": ["src/styles.scss"]
  }
}
```

Note vs the v16 webpack `browser` builder:
- `browser` (entry) instead of `main`.
- Output goes to `dist/app/browser/` (and `dist/app/server/` when SSR is enabled) instead of `dist/app/`.
- `public/` folder for static assets (Angular 18 scaffolding; v17 used `src/assets`).
- `polyfills: []` here because this POC is zoneless (the default generated value is `["zone.js"]`).

Installed versions in the container: `@angular-devkit/build-angular 18.2.21`, `@angular/build 18.2.21`,
`esbuild 0.23.0`, `vite 5.4.21`.

## Why

- **Speed**: Angular reported up to ~87% faster production builds and ~80% faster dev-server cold starts with esbuild + Vite
  (vendor numbers; in this POC a cold production build inside Docker on Windows took ~55 s, dominated by container I/O).
- One builder for client, SSR and prerendering (`server`, `ssr`, `prerender` options) - no separate `server` / `app-shell` targets.
- Native ESM output, modern bundling, better tree-shaking.

## Standalone by default

`ng new` in 17+ generates no `AppModule`:

```ts
// main.ts
bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));

// app.config.ts (POC - zoneless variant; the generated default uses provideZoneChangeDetection({ eventCoalescing: true }))
export const appConfig: ApplicationConfig = {
  providers: [provideExperimentalZonelessChangeDetection(), provideRouter(routes, withComponentInputBinding())],
};
```

Components are generated with `standalone: true` (in 17/18 you still write the flag; it became the default value of the
decorator only in v19). Lazy routes use `loadComponent`, which this POC uses for every feature route - the build
output shows one lazy chunk per route:

```
Initial chunk files | Names                   |  Raw size | Estimated transfer size
chunk-G65LTJ2D.js   | -                       | 153.49 kB |                44.39 kB
main-VAPMEEH7.js    | main                    |  85.38 kB |                21.59 kB
...
Lazy chunk files    | Names                   |  Raw size
chunk-UIUKM2QW.js   | v18-misc-component      |  32.85 kB
chunk-QCFLXCUT.js   | signals-demo-component  |   7.07 kB
chunk-6WFCV2NT.js   | control-flow-component  |   6.99 kB
chunk-WV3YDSLQ.js   | defer-demo-component    |   3.04 kB
chunk-B7NWKSRO.js   | zoneless-demo-component |   2.97 kB
chunk-RDJNZB5W.js   | heavy-chart-component   | 812 bytes    <- @defer dependency
```

Note there is **no `polyfills-*.js` chunk** - zone.js is gone from the bundle.

## Migration notes (existing webpack apps)

- `ng update @angular/cli@18` offers the **optional** `use-application-builder` migration (registered as version
  `18.0.0` in `@schematics/angular/migrations/migration-collection.json` - verified); run it explicitly with
  `ng update @angular/cli --name use-application-builder`. In 17 the switch was manual.
- Or move gradually: `browser` -> `browser-esbuild` (same options), then -> `application`.
- Things that need attention:
  - Custom webpack configs (`@angular-builders/custom-webpack`) don't apply - use esbuild plugins via community builders or drop them.
  - Output path changes to `dist/<app>/browser` - update Dockerfiles / nginx / CI deploy steps.
  - `main` -> `browser`; `server` / `prerender` targets merge into `build`.
  - CommonJS dependencies produce warnings; `require()`-only code may break.
  - Karma unit tests still use webpack in 17/18 (`@angular-devkit/build-angular:karma`) - visible in this POC's test log
    as "Browser application bundle generation complete".
- Standalone migration for NgModule apps: `ng generate @angular/core:standalone` (three modes: convert declarations,
  remove unnecessary NgModules, switch to `bootstrapApplication`).

## Pitfalls

- Deploy scripts expecting `dist/app/index.html` break: it's `dist/app/browser/index.html` now (see this POC's Dockerfile `serve` stage).
- The Vite dev server pre-bundles deps; after `npm install` of a new dep, restart `ng serve` (cache in `.angular/cache`).
- `ng serve` inside Docker on a Windows bind mount: file watching needs `--poll` (used in `docker-compose.yml`).
- Budgets (`anyComponentStyle` 2 kB warn / 4 kB error) still apply - this POC keeps shared styles global.

## Interview Q&A

**Q1. What is the `application` builder?**
The esbuild-based builder (default since 17) that handles browser, SSR and prerender output in one target; `ng serve` uses Vite on top of it.

**Q2. Is webpack removed?**
No - `browser` (webpack) is still supported in 17/18; new projects just default to `application`.

**Q3. How do you migrate?**
`ng update @angular/cli --name use-application-builder` (18+), or switch `browser` -> `browser-esbuild` -> `application` manually; fix output paths and custom webpack usage.

**Q4. What changed in 18 for builds?**
The `@angular/build` package (builders without webpack dependencies), `public/` folder in new projects, and stable defaults; the builder itself is the same.

**Q5. What does "standalone by default" mean in 17?**
`ng new` and `ng generate` produce standalone components and a `bootstrapApplication` app with `app.config.ts` - no `AppModule`. The `standalone: true` flag itself only became the implicit default in v19.

**Q6. Does the new build system affect unit tests?**
In 17/18 Karma still runs through webpack; the `jest` and `web-test-runner` builders exist in `@angular-devkit/build-angular` 18.2 but are experimental.
