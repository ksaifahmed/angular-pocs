# 02 - Route guards and RBAC driven by a .NET JWT

> **The single most important sentence:** guards, `*hasRole` and hidden menu items are **UX only**. Everything in the
> browser can be modified by the user. The real security boundary is the API's `[Authorize]` / `RequireAuthorization()`
> on every endpoint. The POC proves it: `/security-demo` calls admin/manager/finance endpoints as any user and the API
> answers **403** (see also `smoke/smoke-test.mjs` output in `VALIDATION.md`).

## What

| Guard type (functional, v15+) | Runs | Used here for |
|---|---|---|
| `CanActivateFn` | after the route matched, before activation | `authGuard` (logged in?), `roleGuard` (`data.roles`), `anonymousOnlyGuard` (/login) |
| `CanMatchFn` (v14.1+) | while matching - **before a lazy chunk is downloaded** | `roleMatchGuard` on `/admin` (`loadChildren`) |
| `CanDeactivateFn<T>` | when leaving the route | `unsavedChangesGuard` on `/profile` |
| `ResolveFn<T>` | after guards, before activation | `productResolver` (see doc 01) |

Guards return `boolean | UrlTree | Observable/Promise` of those. **Return a `UrlTree` to redirect** instead of calling
`router.navigate()` inside the guard (avoids racing navigations; the router cancels the current one cleanly).

Roles come from the JWT issued by the .NET API. The SPA decodes the payload (base64url JSON) - **without verifying the
signature** (it can't, and it doesn't need to: it's display logic).

## Claim naming: make both sides agree

ASP.NET historically maps short JWT claim names to long WS-* URIs:
`role` -> `http://schemas.microsoft.com/ws/2008/06/identity/claims/role`. If the API issues tokens with
`ClaimTypes.Role` you get that long URI in the token and the SPA has to know it. The POC uses short names everywhere:

API (`api/Program.cs`):
```csharp
bearer.MapInboundClaims = false;                  // keep "role", "sub", "name" as-is
bearer.TokenValidationParameters = new TokenValidationParameters
{
    ...
    RoleClaimType = TokenService.RoleClaim,        // "role" -> IsInRole(), RequireRole(), [Authorize(Roles=...)]
    NameClaimType = TokenService.NameClaim,        // "name" -> User.Identity.Name
};
```

Token creation (`api/Auth/TokenService.cs`) - one role serializes as `"role":"Admin"`, several as `"role":["A","B"]`:
```csharp
claims.AddRange(user.Roles.Select(r => new Claim(RoleClaim, r)));
```

SPA (`web/src/app/core/auth/jwt.ts`) normalizes string/array and falls back to the long URI:
```ts
export function rolesFromPayload(payload: JwtPayload | null): string[] {
  if (!payload) return [];
  const raw = payload.role ?? payload['roles'] ?? payload[MS_ROLE_CLAIM];
  if (raw == null) return [];
  return (Array.isArray(raw) ? raw : [raw]).filter((r): r is string => typeof r === 'string');
}
```
Decoding uses `TextDecoder` because `atob()` alone mangles UTF-8 (names like "Müller").

## The guards

`web/src/app/core/auth/auth.guards.ts`

```ts
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = (route.data['roles'] as string[] | undefined) ?? [];
  if (!auth.isLoggedIn()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  if (auth.hasAnyRole(required)) return true;
  return router.createUrlTree(['/access-denied'], { queryParams: { from: state.url, required: required.join(',') } });
};

export const roleMatchGuard: CanMatchFn = (route: Route, segments: UrlSegment[]) => {
  // same logic, but evaluated before loadChildren downloads the admin chunk
};

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = component =>
  !component?.hasUnsavedChanges() ? true
    : inject(ConfirmService).confirm('You have unsaved changes. Leave this page and discard them?');
```

Route config (`web/src/app/app.routes.ts`):
```ts
{ path: 'reports', canActivate: [authGuard, roleGuard], data: { roles: ['Manager', 'Admin'] }, loadComponent: ... },
{ path: 'admin',   canMatch: [roleMatchGuard],          data: { roles: ['Admin'] },            loadChildren: ... },
{ path: 'profile', canActivate: [authGuard], canDeactivate: [unsavedChangesGuard], loadComponent: ... },
```

| Route | Anonymous | carol (User) | bob (Manager) | alice (Admin) |
|---|---|---|---|---|
| /home, /products | yes | yes | yes | yes |
| /login | yes | -> /dashboard | -> /dashboard | -> /dashboard |
| /dashboard, /profile, /downloads, /security-demo | -> /login?returnUrl | yes | yes | yes |
| /reports | -> /login | -> /access-denied | yes | yes |
| /admin/** | -> /login | -> /access-denied (chunk never loaded) | -> /access-denied | yes |

## `*hasRole` structural directive

`web/src/app/core/auth/has-role.directive.ts` - subscribes to `auth.user$` so it re-renders on login/logout/refresh,
and supports an `else` template via the `hasRoleElse` input (microsyntax `*hasRole="'Admin'; else tpl"`).

```html
<a *hasRole="['Manager', 'Admin']" routerLink="/reports">Reports</a>
<a *hasRole="'Admin'" routerLink="/admin">Admin</a>
<p *hasRole="'Admin'; else notAdmin">admin-only UI</p>
<ng-template #notAdmin>you are not an Admin</ng-template>
```

## The API is the real boundary

`api/Endpoints/DemoApiEndpoints.cs`
```csharp
api.MapGet("/admin/stats", ...).RequireAuthorization(new AuthorizeAttribute { Roles = "Admin" });
api.MapGet("/manager/team", ...).RequireAuthorization(Policies.ManagerOrAdmin);      // RequireRole("Manager","Admin")
api.MapGet("/finance/reports", ...).RequireAuthorization(Policies.FinanceDepartment); // RequireClaim("department","finance")
```

Proof without any UI (from the smoke test):
```
PASS  GET /api/admin/stats as bob -> 403  -> 403
PASS  GET /api/admin/stats as carol -> 403  -> 403
PASS  GET /api/finance/reports as alice -> 403  -> 403    <- Admin role, but not in finance
```

## Pitfalls

- **Treating the guard as security.** If the API forgets `[Authorize]`, the data is public no matter what the guard says.
- **Guard checks "has a session", not "token valid".** An expired access token is fine at navigation time; the next
  API call gets a 401 and the interceptor refreshes it (doc 03). Don't log the user out on navigation just because `exp` passed.
- **Startup race:** after a reload the in-memory token is gone. The POC restores the session in an `APP_INITIALIZER`
  (`AuthService.restoreSession()`), so the initial navigation's guards see the user.
- **`CanMatch` returning `false`** makes the router try the next route - usually `**`, showing 404. Sometimes desired
  (don't reveal that /admin exists); here we return a `UrlTree` to /access-denied.
- **401 vs 403**: 401 = not authenticated (no/invalid/expired token) -> refresh or login. 403 = authenticated but not
  allowed -> access denied page. Never refresh on 403 - a new token has the same roles.
- **Stale roles**: roles are baked into the access token. A role change takes effect on the next refresh (the API
  re-reads the user in `/auth/refresh`), which is one reason for short access-token lifetimes.
- **`*hasRole` inside `OnPush`**: the directive manipulates the view container directly, so it works regardless of
  change detection strategy.

## Interview Q&A

**Q1. If the guard blocks the route, can the user still call the API?**
Yes. A guard only prevents Angular from rendering a component. Anyone can open DevTools, call `fetch()` with the token
from memory/storage, or use curl. That's why every API endpoint has its own authorization. The POC's security demo page
and `AuthorizationTests.AdminEndpoint_RoleRestricted` show the API returning 403 for carol/bob.

**Q2. Where do role checks live?**
Authoritatively on the server: `[Authorize(Roles = "Admin")]`, policies (`RequireRole`, `RequireClaim`, custom
`IAuthorizationRequirement`s) and resource-based checks in handlers ("can this user edit *this* order?"). The client
duplicates coarse checks purely for UX: guards (don't show pages that will fail), `*hasRole` (hide buttons). Keep the
client list of roles derived from the token, not hard-coded per user.

**Q3. `CanActivate` vs `CanMatch`?**
`CanActivate` runs after the route matched; the lazy chunk (`loadChildren`/`loadComponent`) may already be loaded.
`CanMatch` runs during matching: if it fails, the router skips the route (tries the next) and the chunk is not
downloaded. Use `CanMatch` to keep admin code away from non-admins and to have two routes with the same path for
different roles (e.g. `path: 'dashboard'` twice with different components). `CanLoad` is deprecated in favour of `CanMatch`.

**Q4. Roles vs claims vs policies?**
Roles are a special kind of claim ("role"). Policies are named rules on the server that can combine roles, claims and
custom logic. Example here: `FinanceDepartment` requires `department=finance`, so alice (Admin, dept=it) gets 403 while
bob (Manager, dept=finance) gets 200. Policies keep the endpoint declaration stable when the rule changes.

**Q5. Why functional guards instead of class guards?**
Less boilerplate, composable (`canActivate: [authGuard, roleGuard]`), tree-shakable, easy to parametrize via factory
functions (`hasRole('Admin')` returning a `CanActivateFn`), and `inject()` works in them. Class-based `CanActivate`
interfaces are deprecated since v15.2.

**Q6. How do you implement "unsaved changes"?**
A `CanDeactivateFn<HasUnsavedChanges>` that asks the component `hasUnsavedChanges()` and returns `true` or an
`Observable<boolean>` from a confirm dialog. Browser refresh/tab close is not covered by the router: add a
`beforeunload` listener for that.

## Tests

- `web/src/app/core/auth/auth.guards.spec.ts` - anon redirect with returnUrl, auth ok, role allow/deny (string and array
  role claim), canMatch allow/deny/anonymous, anonymousOnly, canDeactivate (pristine / cancel / confirm).
- `web/src/app/core/auth/has-role.directive.spec.ts` - Admin/Manager/User/anonymous rendering, else template, reacts to logout.
- `web/src/app/app.routes.spec.ts` - real router: /admin as User -> /access-denied, /reports User vs Manager, Admin child route.
- `api.Tests/AuthorizationTests.cs` - 401 vs 403, role and policy endpoints for every user.
