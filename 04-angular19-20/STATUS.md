# STATUS - checkpoint (paused on user request)

## 1. Done
- **PLAN.md** written.
- **Container setup:** `Dockerfile` (node:22-bookworm + chromium, stages base/deps/build/test), `docker-compose.yml`
  (install/build/test/serve on 4204), and `.dockerignore`.
- **Scaffold:** Angular CLI 20.3.43, Angular 20.3.35, Node 22.23.5, TypeScript 5.9.3. SSR is enabled.
  The app is **zoneless**: zone.js was removed from the polyfills and `provideZonelessChangeDetection()` is used.
- **POC code:** shell + 9 routes (linked-signal, resource, http-resource, zoneless, hydration, template-syntax,
  effects, control-flow, standalone). There is also an interceptor fake backend (`app/src/app/data`), and the
  `ng g @angular/core:control-flow` migration was run for real into `features/control-flow/migrated`.
- **Build:** `ng build` succeeded in the container (prerendered 7 static routes).
  `docker build --target test -t ng1920-poc:test .` succeeded (exit 0).
- **Tests:** **46 / 46 passing** (Karma, ChromeHeadlessCI `--no-sandbox`) in the dev container. Remaining log
  output: an expected NG0505 warning in the hydration spec (no SSR state in a unit test).
- **Docs:** `docs/00`-`07` are all written. APIs and stability tags were verified against the 20.3 `.d.ts` files.

## 2. In progress when paused
- I had just changed `app/angular.json` to `"security": { "allowedHosts": ["localhost", "127.0.0.1"] }`.
  Reason: running `node dist/app/server/server.mjs` showed that Angular 20.3 rejects the Host header
  `localhost:4000` (SSRF protection) and falls back to CSR.
- A rebuild plus SSR probe (curl of `/http-resource`, `/zoneless`, `/hydration`) was **stopped before it finished**.
  The new `allowedHosts` value is **not yet built or verified**.

## 3. Remaining steps
1. Rebuild and re-run the SSR probe. Expected: `/http-resource` is server-rendered with "Ada Lovelace" and `ngh` attributes, and `/zoneless` serves the CSR shell.
2. Add a short "allowedHosts / NG SSRF host check" pitfall to `docs/04-hydration-and-render-modes.md`.
3. Re-run the full verification: `docker build --target test -t ng1920-poc:test .` then `docker run --rm ng1920-poc:test` (this runs the tests in the image). Not yet run from the image itself, only via bind mount.
4. Write `VALIDATION.md`: commands, versions (`ng version` output is above), test counts, build summary, deviations, and unverified items.
   Unverified items so far: v19 stability labels (from release notes, not typings), HMR not checked by hand, the `ng update` suffix-preservation migration, and real browser hydration (only the HTML markers were checked).
5. Write `README.md`: contents, Docker build/test/serve, doc index.
6. Optional: `docker compose up serve` smoke check on port 4204.

## 4. Commands to resume (Git Bash)
```bash
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
cd /d/angular-pocs/04-angular19-20
# relies on: image ng1920-poc-base (Dockerfile --target base), image ng1920-poc:test, volume ng1920_node_modules
RUN='MSYS_NO_PATHCONV=1 docker run --rm -v D:\\angular-pocs\\04-angular19-20\\app:/app -v ng1920_node_modules:/app/node_modules -w /app -e NG_CLI_ANALYTICS=false -e CHROME_BIN=/usr/bin/chromium ng1920-poc-base'
eval $RUN npx ng build
eval $RUN npx ng test --watch=false --browsers=ChromeHeadlessCI
eval $RUN bash -c "'PORT=4000 node dist/app/server/server.mjs & sleep 8; curl -s localhost:4000/http-resource | head -c 2000'"
docker build --target test -t ng1920-poc:test . && docker run --rm ng1920-poc:test
```
If the base image is missing, rebuild it with `docker build --target base -t ng1920-poc-base .`.

## 5. Known issues and notes
- Builds on the Windows bind mount are slow (about 90-140 s per build or test compile).
- Angular 20 templates reject arrow functions (NG5002). Already fixed; this is documented in doc 06.
- `resource.value()` throws in error state even with `defaultValue`. The demo was fixed and this is documented in doc 02.
- No running containers or background processes are left from this agent.
