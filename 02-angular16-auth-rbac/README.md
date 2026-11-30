# Angular 16 + ASP.NET Core (.NET 10): routing, RBAC guards, JWT refresh, downloads, server validation

Interview-prep POC. Each topic has a doc (explanation, trade-offs, pitfalls, interview Q&A, code from this repo) and
working, tested code.

## What's inside

```
api/          ASP.NET Core minimal API (.NET 10): JWT login/refresh/logout, role + policy endpoints, file download, validation
api.Tests/    xUnit + WebApplicationFactory integration tests
web/          Angular 16.2 standalone SPA: routes, functional guards, *hasRole, interceptors, download, forms
smoke/        smoke-test.mjs - end-to-end checks against the running API (+ recorded output)
docs/         topic docs (index below)
PLAN.md       scope, endpoint + route tables, test plan
VALIDATION.md what was run, versions, results, deviations, limitations
AuthRbac.slnx .NET solution (api + api.Tests)
```

## Demo users (in-memory, DEMO ONLY)

| User | Password | Role | department claim |
|---|---|---|---|
| alice | alice123 | Admin | it |
| bob | bob123 | Manager | finance |
| carol | carol123 | User | sales |

Access tokens live **30 seconds** in Development (`api/appsettings.Development.json`, `Jwt:AccessTokenSeconds`) so you can
watch the silent refresh. The signing key in that file is a labelled demo value.

## Run

Prereqs: .NET SDK 10, Node 18 (officially supported by Angular 16; Node 22 also worked here with a warning), Chrome for tests.

```bash
# 1. API on http://localhost:5080
cd api
dotnet run --launch-profile http

# 2. SPA on http://localhost:4202 (second terminal)
cd web
npm install
npx ng serve            # port 4202 is set in angular.json
```

Open http://localhost:4202, log in (quick buttons on /login), then try:
- **Dashboard** - wait 30 s, click "5 parallel calls": one `/auth/refresh` in the Network tab, all 5 succeed.
- **Security demo** - calls every protected endpoint regardless of your role: API returns 403 (UI guards are UX only).
- Type `/admin` or `/reports` as carol -> Access Denied (`canMatch` / `canActivate` + `data.roles`); the admin chunk is never downloaded.
- **Downloads** - progress bar, `Quartalsbericht-Zürich.csv` name from `filename*=UTF-8''`, broken download shows the ProblemDetails message.
- **Profile** - tick "bypass client validation", submit -> server errors appear on the fields; leave with unsaved changes -> confirm dialog.
- **Products** - `?sort=` and `/products/3?tab=specs` bound to `@Input()`s, resolver, `/products/999` redirect, `/nope` -> 404.

## Test

```bash
dotnet test AuthRbac.slnx                                   # API integration tests
cd web
CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe" npx ng test --watch=false --browsers=ChromeHeadless
npx ng build
# with the API running:
node smoke/smoke-test.mjs                                   # waits ~30 s for token expiry
```

## Docs

1. [docs/01-routing.md](docs/01-routing.md) - child routes, wildcard, params/query params + `withComponentInputBinding()`, `loadComponent`/`loadChildren`, resolver
2. [docs/02-guards-rbac.md](docs/02-guards-rbac.md) - `CanActivateFn`/`CanMatchFn`/`CanDeactivateFn`, JWT roles, `data.roles`, `*hasRole`, why the API is the real security
3. [docs/03-http-interceptors-refresh.md](docs/03-http-interceptors-refresh.md) - `withInterceptors`, Bearer, single-flight refresh, 403 redirect, global errors, token storage trade-offs
4. [docs/04-file-download.md](docs/04-file-download.md) - blob + progress, Content-Disposition + CORS exposed headers, error blob -> ProblemDetails
5. [docs/05-server-validation.md](docs/05-server-validation.md) - `ValidationProblemDetails` -> reactive form controls
6. [docs/06-dotnet-api-jwt-setup.md](docs/06-dotnet-api-jwt-setup.md) - JwtBearer, `RoleClaimType`, policies, refresh rotation + reuse detection, CORS
