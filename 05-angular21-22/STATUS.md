# STATUS: checkpoint 2026-11-26 (paused at the coordinator's request)

## 1. Done
- **PLAN.md** is written. It still needs the post-verification update (see "Remaining").
- **Scaffold**: created inside the container with `npx -y @angular/cli@22.3.0 new app --routing --style=scss --skip-git --ssr=false --skip-install --defaults`
  on `node:24-bookworm`. Versions: Angular/CLI **22.3.0**, TypeScript **6.0.3**, Node **24.22.3**, npm 11.19.1,
  Vitest **5.1.2** + jsdom **31.0.1** (the CLI default runner, no browser needed). `@angular/aria` and `@angular/cdk` 22.3.0 were added.
- **Code (app/src/app)**: shell with nav, plus 8 lazy routes:
  signal-forms, aria (tabs + listbox), resources (httpResource/resource+chain/rxResource + mock-backend interceptor),
  onpush, service (@Service variants), router (browserUrl + isActive), template-syntax, async-di (injectAsync + debounced).
- **Build**: `ng build` passes (initial bundle 292.84 kB raw / 79.05 kB transfer).
- **Tests**: **54 passed / 0 failed** (9 files). Results are the same via `./run.sh` and via `docker build -t ng22-poc .`
  (the Dockerfile runs npm ci, ng build and ng test, and finished OK. Log: `docker-build.log`).
- **Dockerfile**, **docker-compose.yml**, **.dockerignore**, and the **run.sh** helper are written.
- **Docs written**: docs/00-overview, 01-zoneless, 02-signal-forms, 03-vitest, 04-aria, 05-resources,
  06-onpush-default, 07-service-decorator, 08-router, 09-template-syntax.

### Feature verification so far (checked against the 22.3 .d.ts files, CLI output and the build)
| Claimed | Found |
|---|---|
| Zoneless default (v21) | yes. No zone.js and no CD provider in the scaffold, and the test asserts `Zone` is undefined |
| Signal Forms | yes, `@angular/forms/signals`, `@publicApi 22.0`. `form`, `[formField]` (FormField), `submit`, `validateHttp/Async`, `{when}`, `getError`, `reloadValidation` |
| Vitest default | yes, `@angular/build:unit-test` with runner default `"vitest"`. Karma is still an option |
| Angular Aria | yes, stable (no preview tags). Entry points: accordion/combobox/grid/listbox/menu/tabs/toolbar/tree |
| OnPush default + migration | yes. `ChangeDetectionStrategy.Eager`, `Default` deprecated (=1). Migration `change-detection-eager` |
| Resources stable | yes, `@publicApi 22.0`. `chain()` in params, `id` option, `snapshot` |
| `@Service()` | yes. Options `autoProvided:false`, `factory`. **Constructor DI → NG2028 even with factory**. `ng g service` emits @Service. Opt-in `service-migration` schematic |
| RouterLink browserUrl | yes (input signal) |
| `isActive()` | yes, `@publicApi 21.1`. Signature: `(url, router, matchOptions?) => Signal<boolean>` |
| Template arrow fns / spread / instanceof | yes, all compile and are tested. Comments inside tags also work |
| `debounced()` | yes, but **@experimental 22.0**. Returns a `Resource<T>` |
| `injectAsync()` | yes, `@publicApi 22.0`. `{prefetch: onIdle}` |
| Incremental hydration default | yes in the typings (`withIncrementalHydration` deprecated, `withNoIncrementalHydration` added). Doc only |
| Extra (not in the articles) | `@boundary {} @error (let e = $error, r = $reset) {}` works in 22.3. `@content` block exists but is unverified |
| WebMCP names | `declareExperimentalWebMcpTool`, `provideExperimentalWebMcpTools` (plural), `provideExperimentalWebMcpForms` from `@angular/forms/signals` |
| CLI MCP | `ng mcp` with `--root`, `--read-only`, `--local-only` |
| Security hardening | not verifiable from the API (doc only) |
| Other findings | `@switch (sig().kind)` + `@default never;` doesn't narrow (TS2322), so `@let` is needed. `withFetch` is deprecated (fetch is the default). `reportProgress` is deprecated |

## 2. In progress
Writing docs. The last file finished was 09-template-syntax.md. Nothing is running.

## 3. Remaining
1. docs/10-injectasync-debounced.md, docs/11-misc-v22.md (hydration, fetch/withXhr, reportProgress, strictTemplates
   default + migrations list, TS 6, CLI MCP + WebMCP, security hardening from the articles marked unverified),
   docs/12-migration-16-to-22.md (zone.js removal, OnPush default, control flow, signal inputs, Karma→Vitest, inject, @Service).
2. VALIDATION.md: commands, versions (`ng version` output is in STATUS above), 54/54, build summary, claimed-vs-found table (above), deviations, unverified items.
3. README.md: contents, docker build/test/serve on port 4205, doc index.
4. Update PLAN.md: routes changed (`/misc` became `/async-di`); the test plan file names are now `*-demo.spec.ts`/`registration-form.spec.ts`.
5. Optional: smoke-test `ng serve` on 4205 in a container.

## 4. Resume commands (Git Bash)
```bash
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
cd /d/angular-pocs/05-angular21-22
./run.sh npx ng build                   # uses image node:24-bookworm + named volume ng22-node-modules
./run.sh npx ng test --watch=false      # expect 54 passed
docker build -t ng22-poc .              # full reproducible build+test (image ng22-poc:latest exists)
# dev server: docker run --rm -p 4205:4205 ng22-poc
```
These depend on the Docker image `node:24-bookworm`, the named volume `ng22-node-modules` (holds app/node_modules),
and the image `ng22-poc:latest`. No containers are running (all were started with `--rm`).
Typings copied for grepping are in the session scratchpad (temporary). If they're gone, grep inside a container
with `-v ng22-node-modules:/nm:ro`.

## 5. Known issues
- npm 11 `install-scripts` warnings (esbuild/lmdb/msgpackr postinstall skipped). This is harmless: build and tests pass.
- jsdom limits: Aria keyboard tests dispatch keydown events by hand.
- `injectAsync`'s dynamic import isn't tracked by whenStable, so the test uses `vi.waitFor`.
