# PLAN — 02-angular16-auth-rbac

Interview-prep POC: **Angular 16 SPA + ASP.NET Core (.NET 10) API** covering routing, RBAC guards
driven by a JWT, HTTP interceptors with silent refresh, file downloads and server-side validation.

## 1. Scope

| # | Topic | Where it lives |
|---|-------|----------------|
| 1 | Routing: child routes, wildcard/404, params + query params bound to `@Input()` via `withComponentInputBinding()`, `loadComponent` / `loadChildren`, resolver | `web/src/app/app.routes.ts`, `web/src/app/features/products/*` |
| 2 | Functional guards (`CanActivateFn`, `CanMatchFn`, `CanDeactivateFn`), roles from JWT, `data: { roles }`, `*hasRole`, Access Denied page; API is the real security | `web/src/app/core/auth/*`, `api/Program.cs` |
| 3 | `withInterceptors`, Bearer token, 401 → single shared refresh → retry, 403 → /access-denied, global errors | `web/src/app/core/http/*`, `web/src/app/core/auth/auth.service.ts` |
| 4 | File download: blob + progress events, Content-Disposition parsing (`filename*=UTF-8''`), object URL lifecycle, ProblemDetails-in-a-blob error | `web/src/app/features/downloads/*`, `api/Endpoints/FileEndpoints.cs` |
| 5 | Server validation: `ValidationProblemDetails` → reactive form control errors | `web/src/app/features/profile/*`, `api/Endpoints/ProfileEndpoints.cs` |

Out of scope: real user store/DB, HTTPS dev certs, SSR, e2e browser automation (Cypress/Playwright).

## 2. Folder layout

```
02-angular16-auth-rbac/
  PLAN.md  README.md  VALIDATION.md
  docs/                      topic docs (01..06)
  api/                       ASP.NET Core minimal API (.NET 10) on http://localhost:5080
  api.Tests/                 xUnit + WebApplicationFactory integration tests
  web/                       Angular 16.2 standalone app (dev server http://localhost:4202)
  smoke/                     smoke-test.mjs (Node script hitting the running API)
```

## 3. Docs

| File | Content |
|------|---------|
| docs/01-routing.md | route config, child routes, wildcard, params/query params + input binding, lazy loading, resolvers |
| docs/02-guards-rbac.md | functional guards, JWT role claims, `data.roles`, `*hasRole`, UI vs API security |
| docs/03-http-interceptors-refresh.md | functional interceptors, token attach, single-flight refresh, 403 handling, global errors, token storage trade-offs |
| docs/04-file-download.md | blob download, progress, Content-Disposition + CORS exposed headers, blob-error parsing |
| docs/05-server-validation.md | ValidationProblemDetails, mapping onto reactive forms |
| docs/06-dotnet-api-jwt-setup.md | JwtBearer config, RoleClaimType, policies, refresh rotation + reuse detection, CORS |

Each doc: what / when / why / trade-offs → pitfalls → 4–6 interview Q&As → code excerpts with file paths.

## 4. API endpoints (http://localhost:5080)

Demo users (in-memory): `alice / alice123` = Admin (dept it), `bob / bob123` = Manager (dept finance),
`carol / carol123` = User (dept sales).

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | /auth/login | anonymous | `{username,password}` → `{accessToken, refreshToken, expiresIn}`; 401 ProblemDetails on bad creds |
| POST | /auth/refresh | anonymous (refresh token in body) | rotates refresh token; old one rejected; reuse of a used token revokes the whole family |
| POST | /auth/logout | anonymous (refresh token in body) | revokes refresh token family |
| GET | /api/public/info | anonymous | |
| GET | /api/products, /api/products/{id} | anonymous | data for routing/resolver demo (404 ProblemDetails for unknown id) |
| GET | /api/me | authenticated | echoes name/roles/claims |
| GET | /api/admin/stats | role **Admin** | `RequireRole("Admin")` |
| GET | /api/manager/team | policy **ManagerOrAdmin** | `RequireRole("Manager","Admin")` |
| GET | /api/finance/reports | policy **FinanceDepartment** | `RequireClaim("department","finance")` |
| GET | /files/report?format=csv\|txt | authenticated | file bytes + `Content-Disposition` (non-ASCII name → `filename*=UTF-8''`) |
| GET | /files/broken | authenticated | always fails with ProblemDetails JSON (for blob-error handling) |
| POST | /api/profile | authenticated | validation → 400 `ValidationProblemDetails` |

Config: `Jwt:AccessTokenMinutes`-style setting `Jwt:AccessTokenSeconds` (30 in Development), `Jwt:RefreshTokenDays`,
`ClockSkew = 0`. JWT uses short claim names (`sub`, `name`, `role`, `department`), `MapInboundClaims = false`,
`RoleClaimType = "role"`. CORS: origin `http://localhost:4202`, `WithExposedHeaders("Content-Disposition")`.

## 5. Angular routes

| Path | Load | Guard(s) | Roles / notes |
|------|------|----------|---------------|
| `` → `home` | eager | – | public |
| `login` | loadComponent | `anonymousOnlyGuard` | redirects logged-in users away; supports `?returnUrl=` |
| `products` | loadChildren (`products.routes.ts`) | – | public; parent with child routes |
| `products/` (child) | – | – | list; `?sort=` query param bound to `@Input() sort` |
| `products/:id` (child) | – | `productResolver` | `@Input() id`, `@Input() product` (resolved), `@Input() tab` (query param) |
| `dashboard` | loadComponent | `authGuard` | any authenticated user |
| `profile` | loadComponent | `authGuard`, `unsavedChangesGuard` (CanDeactivate) | server-validation form |
| `downloads` | loadComponent | `authGuard` | file download demo |
| `security-demo` | loadComponent | `authGuard` | calls every API endpoint regardless of role → shows API 401/403 |
| `reports` | loadComponent | `authGuard`, `roleGuard` | `data: { roles: ['Manager','Admin'] }` |
| `admin` | loadChildren (`admin.routes.ts`) | `roleMatchGuard` (CanMatch) | `data: { roles: ['Admin'] }`; children `''` (overview) and `users` |
| `access-denied` | loadComponent | – | |
| `**` | loadComponent | – | NotFound |

## 6. Test plan

### .NET (api.Tests, xUnit + WebApplicationFactory)
| Test | Behaviour |
|------|-----------|
| Login_ValidCredentials_ReturnsTokens / Login_InvalidPassword_Returns401 | login |
| AccessToken_ContainsShortRoleClaim | JWT payload uses `role` claim |
| PublicEndpoint_Anonymous_Returns200 | anonymous |
| Me_WithoutToken_Returns401 / Me_WithToken_Returns200 | authenticated |
| AdminEndpoint_UserRole_Returns403 / _ManagerRole_403 / _Admin_200 | role-restricted |
| ManagerPolicy_* , FinancePolicy_* | policy-restricted (role-based and claim-based policies) |
| Refresh_RotatesToken_OldTokenRejected | rotation |
| Refresh_ReuseOfRotatedToken_RevokesFamily | reuse detection |
| Logout_RevokesRefreshToken | logout |
| ExpiredAccessToken_Returns401 (1 s lifetime) | expiry/ClockSkew |
| Download_ReturnsFile_WithContentDisposition_AndExposedHeader | download + CORS expose |
| BrokenDownload_ReturnsProblemDetails | blob-error case |
| Profile_Invalid_Returns400ValidationProblemDetails / Profile_Valid_Returns200 | validation |
| Products_UnknownId_Returns404 | resolver error path |

### Angular (Karma/Jasmine, HttpTestingController, RouterTestingHarness)
| Spec | Behaviour |
|------|-----------|
| jwt.spec | payload decode (base64url, unicode), roles as string/array, expiry |
| auth.guards.spec | authGuard anon→/login?returnUrl, auth ok; roleGuard allow/deny→/access-denied; roleMatchGuard allow/deny; anonymousOnlyGuard; unsavedChangesGuard confirm true/false |
| has-role.directive.spec | renders/hides by role, reacts to login/logout |
| auth.interceptor.spec | attaches Bearer only to API URLs; 401→refresh→retry; concurrent 401s → exactly one refresh; refresh failure → logout + /login; no refresh loop on /auth/* |
| error.interceptor.spec | 403 → /access-denied; skip via HttpContext token; 5xx → notification |
| download.service.spec | filename parsing (quoted, unquoted, `filename*=UTF-8''`), progress events, blob error → ProblemDetails JSON |
| server-validation.spec | `errors` map → control errors (case-insensitive keys, unknown keys → form-level) |
| routing.spec | `withComponentInputBinding()` binds `:id`, query param and resolved data to inputs; wildcard → NotFound |
| profile component spec | submit → 400 → errors shown on controls; canDeactivate dirty state |

### Smoke (smoke/smoke-test.mjs against running API)
login all three users → `/api/admin/stats` per user (expect 200/403/403) → wait for 30 s token to expire → 401 → `/auth/refresh` → 200 with new token → old refresh token rejected → download report (headers + size) → broken download ProblemDetails → profile validation 400.

## 7. Build / run

```bash
# API
cd api && dotnet run --urls http://localhost:5080
cd .. && dotnet test api.Tests
# SPA
cd web && npm install && npx ng serve --port 4202
CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe" npx ng test --watch=false --browsers=ChromeHeadless
npx ng build
# Smoke
node smoke/smoke-test.mjs
```
Toolchain: local Node 22.12 first; fall back to Docker `node:18-bookworm` if Angular 16 CLI/Karma misbehave (record in VALIDATION.md).
