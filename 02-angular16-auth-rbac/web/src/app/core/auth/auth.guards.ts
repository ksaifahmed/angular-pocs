import { inject } from '@angular/core';
import { CanActivateFn, CanDeactivateFn, CanMatchFn, Route, Router, UrlSegment } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { ConfirmService } from '../ui/confirm.service';

/**
 * REMINDER: every guard here is UX only. A user can edit JS, call the API with curl, or flip a
 * boolean in DevTools. The API's [Authorize]/RequireAuthorization() is the real security boundary.
 */

/** Authenticated-only routes. Anonymous users are sent to /login?returnUrl=... */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Role-restricted routes: reads `data: { roles: [...] }` from the route config. */
export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = (route.data['roles'] as string[] | undefined) ?? [];

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
  if (auth.hasAnyRole(required)) return true;
  return router.createUrlTree(['/access-denied'], { queryParams: { from: state.url, required: required.join(',') } });
};

/**
 * CanMatch runs BEFORE the lazy chunk is downloaded. If it fails, the admin bundle is never fetched.
 * Returning `false` would let the router try the next route (usually ** => 404, hiding that the page exists);
 * here we return a UrlTree to /access-denied for clearer UX.
 */
export const roleMatchGuard: CanMatchFn = (route: Route, segments: UrlSegment[]) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = (route.data?.['roles'] as string[] | undefined) ?? [];
  const url = '/' + segments.map(s => s.path).join('/');

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: url } });
  }
  if (auth.hasAnyRole(required)) return true;
  return router.createUrlTree(['/access-denied'], { queryParams: { from: url, required: required.join(',') } });
};

/** /login is for anonymous users only. */
export const anonymousOnlyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).createUrlTree(['/dashboard']) : true;
};

/** Implemented by components that can hold unsaved edits. */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component): boolean | Observable<boolean> => {
  if (!component?.hasUnsavedChanges()) return true;
  return inject(ConfirmService).confirm('You have unsaved changes. Leave this page and discard them?');
};
