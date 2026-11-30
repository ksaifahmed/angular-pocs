# STATUS - checkpoint (2026-11-26)

## 1. Done
- PLAN.md written.
- App scaffolded in `app/` with `npx -y @angular/cli@16.2 new app --standalone --routing --style=scss --skip-git --defaults`
  (CLI 16.2.16, @angular/core 16.2.12, TypeScript 5.1.6, RxJS 7.8.2).
- All POC code implemented: shell + 5 lazy routes (`fundamentals`, `signals`, `change-detection`, `forms`, `rxjs`).
- All 5 docs written in `docs/` (01..05). README.md written.
- Specs written for every topic (72 tests). `app/karma.conf.js` added (with `ChromeHeadlessNoSandbox` launcher) and
  wired into angular.json via `karmaConfig`.
- `docker/Dockerfile` (node:18-bookworm + chromium), image `ng16poc-chromium` built.
- **Production build: PASS** in Docker (Node 18.20.8). Initial total 262.84 kB (74.68 kB transfer), 7 lazy chunks.
- **Tests (first run, Docker): 72 executed, 70 passed, 2 failed.**

## 2. In progress: fixing the 2 failing tests (honest fixes, no skipping)
1. `signals/signals.spec.ts` "signals compare with Object.is: mutating an array in place is not a change". Expected 1, got 2.
   Root cause (verified in node_modules/@angular/core/fesm2022/core.mjs:2419): in **v16**, `defaultEquals` treats
   objects as **never equal** (`(a === null || typeof a !== 'object') && Object.is(a, b)`). So `update()` returning
   the same array reference still notifies. Pure `Object.is` equality only arrived in v17.
   Fix to do: rewrite the test to assert v16 behavior: `list().push(x)` without set leaves computed stale; `update`
   returning the same ref DOES notify in v16. Then correct `docs/02-signals.md` (Equality section, Pitfalls, Q&A),
   and remove the "Object.is" wording for objects in `signals-page.component.ts` comment `addTodo`.
2. `rxjs/rxjs.spec.ts` "shareReplay page: 3 async pipes -> 1 shared request vs 3 unshared" fails with NG0100
   ExpressionChangedAfterItHasBeenChecked in RxjsPageComponent (0 -> 3). Cause: the `fetch-counts` paragraph
   reads `config.fetchCount`/`fetchCountNoCache`, and these are incremented *during* change detection when the
   async pipes subscribe (defer runs on subscribe). This is a real bug in the demo page, not just the test.
   Fix to do: e.g. increment the counters asynchronously or expose them as signals/BehaviorSubjects updated
   outside the render pass, or render the counts in a separate place after a tick. Simplest: in `ConfigService`
   keep the counters but move the `<p class="fetch-counts">` so it reads them via an observable/signal set in a
   `queueMicrotask`/`delay(0)`, or subscribe from a button click handler instead of async pipes in the template.

## 3. Remaining steps (from PLAN.md)
- Apply the 2 fixes above, re-run tests until 72/72 green, re-run `ng build`.
- Optional smoke test: `ng serve` in Docker on port 4201, then stop it.
- Write VALIDATION.md (commands, versions, counts, build summary, deviations, limitations).
- Delete the stray empty `docker-build.log` in this folder (an unused redirect target).
- Final report.

## 4. How to resume (Git Bash)
```bash
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
cd /d/angular-pocs/01-angular16-fundamentals
# image already built; rebuild if missing:
docker build -t ng16poc-chromium docker
# node_modules live in the named volume ng16poc_node_modules (already populated by npm ci)
MSYS_NO_PATHCONV=1 docker run --rm -v "D:\\angular-pocs\\01-angular16-fundamentals\\app:/app" -v ng16poc_node_modules:/app/node_modules \
  ng16poc-chromium sh -c "npx ng test --watch=false --browsers=ChromeHeadlessNoSandbox --reporters=progress"
MSYS_NO_PATHCONV=1 docker run --rm -v "D:\\angular-pocs\\01-angular16-fundamentals\\app:/app" -v ng16poc_node_modules:/app/node_modules \
  ng16poc-chromium npx ng build
```
The image sets `CHROME_BIN=/usr/bin/chromium` and `NG_CLI_ANALYTICS=false`. If the volume is empty, run `npm ci` in the
container first. The host `app/node_modules` was installed with Windows Node 22 and is NOT used by the container.

## 5. Known issues / blockers
- **Local Node 22.12 does not work**: `ng build` hangs indefinitely at "Generating browser application bundles
  (phase: setup)" with near-zero CPU (tried twice, 5+ minutes each). `tsc` and `ngc` type checks pass locally.
  Hence Docker with Node 18 is used (allowed fallback in the brief).
- Docker builds are slow on this machine (~200 s for `ng build`, because of the bind mount). Simple host shell
  commands also sometimes stall (cat/docker ps timing out), probably from machine load with parallel agents.
- No containers or dev servers left running. All my containers were run with `--rm`.
