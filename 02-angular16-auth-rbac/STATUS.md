# STATUS (checkpoint 2026-11-26)

## 1. Done
- **PLAN.md**: written.
- **API (`api/`, .NET 10.0.404, JwtBearer 10.0.15)**: fully implemented. `Program.cs`, `Auth/*`, `Endpoints/*`. Dev config has a DEMO ONLY key and 30 s access tokens.
- **api.Tests**: written. `dotnet test AuthRbac.slnx` = **34 passed, 0 failed**.
- **Smoke test** (`smoke/smoke-test.mjs`): run against the live API. **All checks passed** (login, per-user 200/403 on admin/manager/finance, expiry -> 401, refresh rotation, reuse detection, download headers incl. `filename*=UTF-8''` + exposed header, broken ProblemDetails, validation 400). Output saved to `smoke/smoke-output.txt`.
- **Angular (`web/`, Angular 16.2.12, CLI 16.2.16, TS 5.1.6, local Node 22.12 with an "unsupported" warning)**: all code written (routes, guards, `*hasRole`, interceptors, AuthService, download, profile/validation, pages, admin/products lazy areas).
- **`ng build` (production)**: **succeeded** (initial 357 kB, lazy chunks for downloads/profile/products/admin). That build ran BEFORE one small refactor: HomeComponent moved to `features/pages/home.component.ts` so `pages.ts` is lazy. Rebuild needed.
- **Specs written (not yet run)**: jwt, auth.service, auth.guards, has-role.directive, auth.interceptor (incl. concurrent 401 -> 1 refresh), error.interceptor, download.service, server-validation, profile.component, app.routes (RouterTestingHarness), app.component.
- **Docs**: docs/01..06 written. README.md written.

## 2. In progress when stopped
- `ng test --watch=false --browsers=ChromeHeadless` was still in the "Generating browser application bundles (phase: setup)" stage. **No results yet.** The process was stopped for the checkpoint. On this machine each Angular compile takes about 12 minutes because 5 agents share it.

## 3. Remaining steps
1. Run the Angular tests and fix any failures. Never skip or delete tests. Things to watch:
   - query-param inputs in app.routes.spec (whether 16.2 resets missing inputs to undefined)
   - async timing in the resolver-redirect test
   - template type checks
2. Re-run `ng build` after the HomeComponent move.
3. Write VALIDATION.md: commands, versions, test counts, smoke excerpts (from `smoke/smoke-output.txt`), deviations, limitations.
4. Update the docs if fixes change any code they quote.
5. Optional: run `ng serve` on port 4202 against the API and check CORS and the UI in a real browser. Not done yet.
6. Final report.

## 4. Resume commands (Git Bash)
```bash
cd /d/angular-pocs/02-angular16-auth-rbac
dotnet test AuthRbac.slnx                       # API tests (34)
cd web
export NG_CLI_ANALYTICS=false CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe"
node node_modules/@angular/cli/bin/ng.js test --watch=false --browsers=ChromeHeadless > ../test.log 2>&1   # run in background, slow
node node_modules/@angular/cli/bin/ng.js build > ../build.log 2>&1
# smoke: terminal 1
cd ../api && dotnet run --launch-profile http   # http://localhost:5080
# terminal 2
node smoke/smoke-test.mjs
```
No Docker was used: no images, volumes or containers. Calling ng.js directly with `NG_CLI_ANALYTICS=false` avoided the silent exit/prompt seen with `npx ng`.

## 5. Known issues / notes
- Node 22 is outside Angular 16's supported range. The CLI warns, but build works. Docker `node:18-bookworm` is the fallback if Karma misbehaves.
- Builds and tests are very slow on this shared machine. Use background runs and log files.
- Logs in the folder root: `build.log`, `test.log`, `api-run.log` (scratch; can be deleted).
