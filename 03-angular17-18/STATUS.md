# STATUS - checkpoint (paused by coordinator request)

## 1. Done
- **PLAN.md**: written.
- **Container setup**: app scaffolded inside `node:20-bookworm` with `@angular/cli@18`. `Dockerfile` has the stages chromium/deps/build/test/serve. Also written: `docker-compose.yml` (test/build/dev on 4203) and `.dockerignore`. `karma.conf.js` was generated with the `ChromeHeadlessCI` (`--no-sandbox`) launcher. The lockfile was regenerated (`npm install --package-lock-only`) so `npm ci` works.
- **Versions** (from `ng version` in the container): Angular 18.2.14, CLI 18.2.21, Node 20.20.2, TypeScript 5.5.4, zone.js 0.14.10, vite 5.4.21, esbuild 0.23.0.
- **POC code** (`app/src/app/`): the shell with nav, plus zoneless `app.config.ts` (`polyfills: []`). `app.routes.ts` has redirectTo functions. Feature routes: control-flow (legacy, plus the real `ng g @angular/core:control-flow` output in `migrated/`), defer, signals (input/model/output/queries, legacy counter), zoneless, v18-misc (ng-content fallback, form.events, @let).
- **Build**: `ng build` succeeds in the container. Initial bundle is 250.43 kB (69.72 kB transfer). There is one lazy chunk per route plus `heavy-chart-component` (the @defer chunk) and no polyfills chunk.
- **Tests**: **58/58 pass** (0 failed). This was checked two ways: in the dev loop, and through the Dockerfile `test` stage (`docker run --rm ng18-poc-test`).
- **Docs written**: `docs/00-overview.md`, `01-control-flow.md`, `02-defer.md`, `03-signal-inputs-model-output-queries.md`, `04-build-system.md`, `05-zoneless.md`. 05 just had a backtick-mangled paragraph repaired; it should read fine now.

## 2. In progress
- Was finishing `docs/05-zoneless.md` (complete apart from a final read-through).

## 3. Remaining steps
1. Write `docs/06-v18-misc.md`: ng-content fallback, redirectTo fn, `control.events` (note: re-emitted parent events carry the parent value with `source` = child), `@let`, `withEventReplay()` (verified `@developerPreview` in platform-browser typings), doc-level hydration.
2. Write `VALIDATION.md` with the commands, versions, 58/58 tests, the build summary and the deviations listed below.
3. Write `README.md`.
4. Optional: try `docker compose up dev` (port 4203) and the `serve` stage.
5. Final report to the coordinator.

Deviations and findings to record:
- `ZonelessDemoComponent` uses Default CD, not OnPush, so the zone vs zoneless contrast is isolated.
- A parent computed that read a child's `input.required()` via `viewChildren` threw NG0950, because embedded views from `@for` get their inputs after the parent's bindings. It was replaced with a non-required `label()`.
- The test bundle keeps zone.js, which logs the harmless NG0914 warning in the zoneless specs.
- Docs mark the Angular 17 Node/TS ranges and the post-18 stability claims (v19/v20) as not verified in the container.

## 4. Resume commands (Git Bash)
```bash
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
# images used: node:20-bookworm, ng18poc-chromium (Dockerfile --target chromium), ng18-poc-build, ng18-poc-test
# named volume with node_modules: ng18poc_node_modules
cd /d/angular-pocs/03-angular17-18
# dev-loop build
MSYS_NO_PATHCONV=1 docker run --rm -v "D:\\angular-pocs\\03-angular17-18\\app:/app" -v ng18poc_node_modules:/app/node_modules -w /app node:20-bookworm npx ng build
# dev-loop tests
MSYS_NO_PATHCONV=1 docker run --rm -v "D:\\angular-pocs\\03-angular17-18\\app:/app" -v ng18poc_node_modules:/app/node_modules -w /app ng18poc-chromium npx ng test --watch=false --browsers=ChromeHeadlessCI
# reproducible (Dockerfile)
docker build --target build -t ng18-poc-build . && docker build --target test -t ng18-poc-test . && docker run --rm ng18-poc-test
```

## 5. Known issues / blockers
- No blockers.
- In Git Bash, avoid inline `node -e`/sed with backticks: they caused mangled edits twice. Use the Write/Edit tools instead.
- No containers are left running; all runs used `--rm`.
