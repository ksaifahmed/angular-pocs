import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../ui/notification.service';

/** Opt a request out of global error UX (e.g. the security demo wants to SHOW the 403, not redirect). */
export const SKIP_GLOBAL_ERROR_HANDLING = new HttpContextToken<boolean>(() => false);

/**
 * Global HTTP error UX. Registered BEFORE authInterceptor in withInterceptors([...]), so it sees
 * responses AFTER the refresh/retry logic has run (interceptors unwind in reverse order).
 *  - 403 -> /access-denied (authenticated but not allowed)
 *  - 0   -> network/CORS error toast
 *  - 5xx -> server error toast
 *  - 400/404/409... are left to the caller (forms map 400 ValidationProblemDetails onto controls).
 * The error is always re-thrown so callers can still react.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && !req.context.get(SKIP_GLOBAL_ERROR_HANDLING)) {
        if (err.status === 403) {
          router.navigate(['/access-denied'], { queryParams: { from: router.url, api: new URL(req.url, 'http://x').pathname } });
        } else if (err.status === 0) {
          notify.error('Network error: the API is unreachable (is it running on http://localhost:5080?).');
        } else if (err.status >= 500) {
          notify.error(`Server error ${err.status}. Please try again later.`);
        }
      }
      return throwError(() => err);
    }),
  );
};
