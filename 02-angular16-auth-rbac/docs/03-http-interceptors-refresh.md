# 03 - HttpClient, functional interceptors, silent refresh

## What

- `provideHttpClient(withInterceptors([...]))` registers **functional interceptors** (`HttpInterceptorFn`, v15+):
  plain functions `(req, next) => Observable<HttpEvent>` that can use `inject()`.
- `authInterceptor` attaches `Authorization: Bearer <token>` to API calls and handles **401 -> refresh -> retry**
  with a **single shared in-flight refresh**.
- `errorInterceptor` gives global UX for 403 (redirect to /access-denied), 0 (network/CORS) and 5xx (toast).
- `GlobalErrorHandler` (Angular `ErrorHandler`) catches anything nobody handled.
- `HttpContextToken`s let individual requests opt out (`SKIP_TOKEN_REFRESH`, `SKIP_GLOBAL_ERROR_HANDLING`).

## Flow

```
component -> errorInterceptor -> authInterceptor -> backend
                                   | 401
                                   v
                       auth.refreshAccessToken()  <-- shared by ALL concurrent 401s (one POST /auth/refresh)
                                   | new access + rotated refresh token
                                   v
                       next(req with new Bearer)   (retry once; does not re-enter authInterceptor)
                                   | 403?
component <- errorInterceptor  ----+  -> router.navigate(['/access-denied'])
```

Registration order matters (`web/src/app/app.config.ts`):
```ts
provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
```
Requests flow left -> right, responses right -> left. `errorInterceptor` is outermost, so it only sees the *final*
result - after the refresh/retry inside `authInterceptor` has had its chance. A 401 that was successfully recovered
never reaches it.

## Code

### Attaching the token + 401 handling - `web/src/app/core/http/auth.interceptor.ts`

```ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const apiBase = inject(API_BASE_URL);

  const isApiCall = req.url.startsWith(apiBase);
  const isAuthEndpoint = req.url.startsWith(`${apiBase}/auth/`);
  if (!isApiCall || isAuthEndpoint) return next(req);   // never leak tokens; never refresh the refresh call

  const sentToken = auth.getAccessToken();
  const outgoing = sentToken ? withBearer(req, sentToken) : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 ||
          req.context.get(SKIP_TOKEN_REFRESH) || !auth.hasRefreshToken()) {
        return throwError(() => err);
      }
      // Someone else already refreshed while this request was in flight -> just retry.
      const current = auth.getAccessToken();
      if (current && current !== sentToken) return next(withBearer(req, current));

      return auth.refreshAccessToken().pipe(
        catchError(() => throwError(() => err)),            // surface the ORIGINAL 401
        switchMap(newToken => next(withBearer(req, newToken))),
      );
    }),
  );
};
```

### Single in-flight refresh - `web/src/app/core/auth/auth.service.ts`

```ts
refreshAccessToken(): Observable<string> {
  if (this.refreshInFlight$) return this.refreshInFlight$;      // join the running refresh

  const refreshToken = this.storage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return throwError(() => new Error('No refresh token'));

  this.refreshInFlight$ = this.http.post<TokenResponse>(`${this.apiBase}/auth/refresh`, { refreshToken }).pipe(
    tap(res => this.setSession(res)),
    map(res => res.accessToken),
    catchError(err => { this.sessionExpired(); return throwError(() => err); }), // once, not per request
    finalize(() => (this.refreshInFlight$ = null)),
    shareReplay({ bufferSize: 1, refCount: false }),
  );
  return this.refreshInFlight$;
}
```

Why `shareReplay` and `refCount: false`: every waiting request subscribes to the same observable; the HTTP call is made
once; a subscriber that unsubscribes (component destroyed) must not cancel the refresh for everybody else. `finalize`
clears the cached observable so the *next* expiry triggers a new refresh.

Alternative pattern you'll see in interviews: a `BehaviorSubject<string | null>` + `isRefreshing` flag; waiting
requests do `refreshSubject.pipe(filter(Boolean), take(1), switchMap(...))`. Same idea, more moving parts.

### Global error UX - `web/src/app/core/http/error.interceptor.ts`

```ts
if (err.status === 403) router.navigate(['/access-denied'], { queryParams: { from: router.url, api: path } });
else if (err.status === 0) notify.error('Network error: the API is unreachable ...');
else if (err.status >= 500) notify.error(`Server error ${err.status}. Please try again later.`);
return throwError(() => err);  // always rethrow: callers (forms!) still need the error
```

Opting out per request:
```ts
this.http.get(url, { context: new HttpContext().set(SKIP_GLOBAL_ERROR_HANDLING, true) })
```

## Token storage trade-offs (POC: access token in memory, refresh token in sessionStorage)

| Storage | XSS can steal it? | CSRF risk | Survives reload | Notes |
|---|---|---|---|---|
| **Memory** (JS variable) | Only while the page runs (attacker can still *use* it during XSS) | none | no | Best for short-lived access tokens. Needs a refresh on reload (`APP_INITIALIZER` here). |
| **sessionStorage** | yes | none | yes, per tab | POC's choice for the refresh token: simple cross-origin demo. Not shared between tabs. |
| **localStorage** | yes, persistently | none | yes, all tabs | Easiest and most criticised. Any XSS = long-lived token theft. |
| **httpOnly Secure SameSite cookie** | **no** (JS can't read it) | yes -> SameSite=Strict/Lax + anti-forgery token or custom header | yes | Recommended for refresh tokens (cookie scoped to `Path=/auth/refresh`). Cross-site SPA+API needs `SameSite=None; Secure` and `withCredentials`. |
| **BFF** (backend-for-frontend) | no tokens in the browser at all | handled by BFF (cookie session) | yes | Current OAuth best practice for SPAs (IETF "OAuth 2.0 for Browser-Based Apps"). |

Rotation + reuse detection on the API (doc 06) limits the damage of a stolen refresh token: the first use by either
party rotates it; the second use is detected and revokes the whole family.

## Pitfalls

- **Refresh storms**: without de-duplication, 5 parallel calls after expiry = 5 refresh calls. With rotating refresh
  tokens the 2nd..5th look like **replays** and the API revokes the session -> user is logged out. Tested in
  `auth.interceptor.spec.ts` ("concurrent 401s trigger exactly ONE refresh call").
- **Infinite loops**: never run refresh logic for `/auth/refresh` itself, and retry only once (the retry calls `next`,
  which skips the current interceptor).
- **Late 401s**: a request sent with the old token may fail *after* the refresh finished. Compare the token the request
  was sent with to the current one and just retry (no second refresh).
- **Leaking tokens**: only attach the header to your API's origin.
- **Swallowing errors**: interceptors should rethrow; otherwise components never learn about 400s.
- **Refresh failure UX**: clear the session once (inside the shared pipe) and navigate to `/login?reason=expired&returnUrl=...`.
- **Proactive refresh** (timer before `exp`) is an optimisation, not a replacement: clocks drift, laptops sleep, so
  keep the 401 path.
- **CORS + 401**: if the API's CORS middleware doesn't run on error responses the browser reports status 0, not 401.
  `UseCors()` must be before `UseAuthentication()` (it is, in `api/Program.cs`).

## Interview Q&A

**Q1. How do you stop multiple 401s from firing multiple refresh calls?**
Cache the in-flight refresh observable (`shareReplay`) or use a `BehaviorSubject` + flag; every 401 subscribes to the
same refresh and retries once it emits. Clear the cache in `finalize`. Also skip the refresh if the token already
changed since the request was sent.

**Q2. What happens if the token expires mid-page?**
Nothing visible: the next API call gets 401 (`WWW-Authenticate: Bearer error="invalid_token", error_description="The token expired..."`),
the interceptor refreshes, retries, and the component receives the data. Only if the refresh token is also
expired/revoked does the user see the login page (with `returnUrl`).

**Q3. localStorage vs memory vs httpOnly cookie for tokens?**
See the table. Short answer: access token in memory; refresh token in an httpOnly Secure SameSite cookie (or a BFF so
no tokens reach JS). localStorage is convenient but any XSS steals long-lived tokens. XSS defeats *all* SPA token
storage to some degree (attacker can make requests as the user) - CSP and output encoding are the primary defence.

**Q4. Why functional interceptors (`withInterceptors`) over class-based `HTTP_INTERCEPTORS`?**
They're plain functions with `inject()`, explicit order in one array, tree-shakable, no multi-provider token, easy to
unit test. Class interceptors still work via `withInterceptorsFromDi()`.

**Q5. How do you skip an interceptor for one request?**
`HttpContextToken` - e.g. `new HttpContext().set(SKIP_GLOBAL_ERROR_HANDLING, true)`. Better than magic headers
(which leak to the server) or URL lists.

**Q6. 401 vs 403 in the interceptor?**
401: not authenticated -> try refresh, else login. 403: authenticated but forbidden -> never refresh (same roles in
the new token), show access denied.

## Tests

- `web/src/app/core/http/auth.interceptor.spec.ts` - Bearer only for API URLs; anonymous; 401 -> refresh -> retry
  with new token + rotated refresh token stored; **4 concurrent 401s -> exactly one `/auth/refresh`**; late 401 after
  refresh -> retry without second refresh; refresh failure -> logout + `/login?reason=expired`; no retry loop;
  no refresh for `/auth/*`; `SKIP_TOKEN_REFRESH`; no refresh token -> pass-through.
- `web/src/app/core/http/error.interceptor.spec.ts` - 403 redirect (+ opt-out), 5xx toast, status 0 toast, 400/404 untouched.
- `web/src/app/core/auth/auth.service.spec.ts` - login decoding, restoreSession success/failure, logout revocation.
- `api.Tests/AuthTests.cs` - expired token 401 with `invalid_token`, refresh rotation, reuse detection, logout.
