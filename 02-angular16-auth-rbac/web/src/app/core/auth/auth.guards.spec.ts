import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  ActivatedRouteSnapshot,
  Route,
  Router,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom, isObservable, of } from 'rxjs';
import { AuthService } from './auth.service';
import { HasUnsavedChanges, anonymousOnlyGuard, authGuard, roleGuard, roleMatchGuard, unsavedChangesGuard } from './auth.guards';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { ConfirmService } from '../ui/confirm.service';
import { API, MemoryStorage, tokenResponse } from '../../testing/test-helpers';

describe('auth guards', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let router: Router;

  const state = (url: string) => ({ url } as RouterStateSnapshot);
  const routeWithRoles = (roles?: string[]) => ({ data: roles ? { roles } : {} } as unknown as ActivatedRouteSnapshot);

  function loginAs(role: string | string[]) {
    auth.login('u', 'p').subscribe();
    http.expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'u', role }));
  }

  function run<T>(fn: () => T): T {
    return TestBed.runInInjectionContext(fn);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  describe('authGuard (CanActivateFn)', () => {
    it('redirects anonymous users to /login with returnUrl', () => {
      const result = run(() => authGuard(routeWithRoles(), state('/dashboard'))) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fdashboard');
    });

    it('allows authenticated users', () => {
      loginAs('User');
      expect(run(() => authGuard(routeWithRoles(), state('/dashboard')))).toBeTrue();
    });
  });

  describe('roleGuard (CanActivateFn + data.roles)', () => {
    it('allows a user with one of the required roles', () => {
      loginAs('Manager');
      expect(run(() => roleGuard(routeWithRoles(['Manager', 'Admin']), state('/reports')))).toBeTrue();
    });

    it('allows when the token carries a role array', () => {
      loginAs(['User', 'Admin']);
      expect(run(() => roleGuard(routeWithRoles(['Admin']), state('/reports')))).toBeTrue();
    });

    it('denies a user without the role -> /access-denied', () => {
      loginAs('User');
      const result = run(() => roleGuard(routeWithRoles(['Manager', 'Admin']), state('/reports'))) as UrlTree;
      expect(result instanceof UrlTree).toBeTrue();
      expect(router.serializeUrl(result)).toBe('/access-denied?from=%2Freports&required=Manager,Admin');
    });

    it('sends anonymous users to /login, not to access-denied', () => {
      const result = run(() => roleGuard(routeWithRoles(['Admin']), state('/reports'))) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Freports');
    });
  });

  describe('roleMatchGuard (CanMatchFn)', () => {
    const adminRoute: Route = { path: 'admin', data: { roles: ['Admin'] } };
    const segments = [new UrlSegment('admin', {}), new UrlSegment('users', {})];

    it('matches for Admin', () => {
      loginAs('Admin');
      expect(run(() => roleMatchGuard(adminRoute, segments))).toBeTrue();
    });

    it('does not match for User -> UrlTree to /access-denied', () => {
      loginAs('User');
      const result = run(() => roleMatchGuard(adminRoute, segments)) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/access-denied?from=%2Fadmin%2Fusers&required=Admin');
    });

    it('anonymous -> /login', () => {
      const result = run(() => roleMatchGuard(adminRoute, segments)) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fadmin%2Fusers');
    });
  });

  describe('anonymousOnlyGuard', () => {
    it('lets anonymous users see /login', () => {
      expect(run(() => anonymousOnlyGuard(routeWithRoles(), state('/login')))).toBeTrue();
    });

    it('sends logged-in users to /dashboard', () => {
      loginAs('User');
      const result = run(() => anonymousOnlyGuard(routeWithRoles(), state('/login'))) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/dashboard');
    });
  });

  describe('unsavedChangesGuard (CanDeactivateFn)', () => {
    const component = (dirty: boolean): HasUnsavedChanges => ({ hasUnsavedChanges: () => dirty });
    const callGuard = (c: HasUnsavedChanges) =>
      run(() => unsavedChangesGuard(c, routeWithRoles(), state('/profile'), state('/home')));

    async function resolve(v: unknown): Promise<unknown> {
      return isObservable(v) ? firstValueFrom(v as Observable<unknown>) : v;
    }

    it('allows leaving a pristine form without asking', async () => {
      const confirm = spyOn(TestBed.inject(ConfirmService), 'confirm');
      expect(await resolve(callGuard(component(false)))).toBeTrue();
      expect(confirm).not.toHaveBeenCalled();
    });

    it('asks and blocks when the user cancels', async () => {
      spyOn(TestBed.inject(ConfirmService), 'confirm').and.returnValue(of(false));
      expect(await resolve(callGuard(component(true)))).toBeFalse();
    });

    it('asks and allows when the user confirms', async () => {
      spyOn(TestBed.inject(ConfirmService), 'confirm').and.returnValue(of(true));
      expect(await resolve(callGuard(component(true)))).toBeTrue();
    });
  });
});
