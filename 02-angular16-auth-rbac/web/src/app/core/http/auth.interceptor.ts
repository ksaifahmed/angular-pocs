import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from '../config';

/** Opt a request out of the 401 -> refresh -> retry logic. */
export const SKIP_TOKEN_REFRESH = new HttpContextToken<boolean>(() => false);

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * 1. Attaches `Authorization: Bearer <access token>` — ONLY for our API (never leak tokens to 3rd-party URLs).
 * 2. On 401: obtains a new access token via AuthService.refreshAccessToken() (single shared in-flight call)
 *    and retries the original request once with the new token.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const apiBase = inject(API_BASE_URL);

  const isApiCall = req.url.startsWith(apiBase);
  const isAuthEndpoint = req.url.startsWith(`${apiBase}/auth/`);
  if (!isApiCall || isAuthEndpoint) {
    // /auth/login and /auth/refresh must never trigger a refresh themselves (infinite loop).
    return next(req);
  }

  const sentToken = auth.getAccessToken();
  const outgoing = sentToken ? withBearer(req, sentToken) : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        !(err instanceof HttpErrorResponse) ||
        err.status !== 401 ||
        req.context.get(SKIP_TOKEN_REFRESH) ||
        !auth.hasRefreshToken()
      ) {
        return throwError(() => err);
      }

      // Another request already refreshed while this one was in flight -> just retry with the newer token.
      const current = auth.getAccessToken();
      if (current && current !== sentToken) {
        return next(withBearer(req, current));
      }

      return auth.refreshAccessToken().pipe(
        // Refresh failed: AuthService already cleared the session + navigated to /login. Surface the ORIGINAL 401.
        catchError(() => throwError(() => err)),
        // `next` = rest of the chain, so the retry does NOT re-enter this interceptor (no retry loop).
        switchMap(newToken => next(withBearer(req, newToken))),
      );
    }),
  );
};
