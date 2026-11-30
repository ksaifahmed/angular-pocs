import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor, SKIP_TOKEN_REFRESH } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';
import { AuthService, REFRESH_TOKEN_KEY } from '../auth/auth.service';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { API, MemoryStorage, tokenResponse } from '../../testing/test-helpers';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;
  let storage: MemoryStorage;
  let router: Router;

  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  function login(refreshToken = 'rt-1') {
    auth.login('carol', 'carol123').subscribe();
    ctrl.expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'carol', role: 'User', v: 1 }, refreshToken));
    return auth.getAccessToken()!;
  }

  beforeEach(() => {
    storage = new MemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: storage },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => ctrl.verify());

  it('attaches the Bearer token to API calls', () => {
    const token = login();
    http.get(`${API}/api/me`).subscribe();
    const req = ctrl.expectOne(`${API}/api/me`);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    req.flush({});
  });

  it('does NOT attach the token to third-party URLs', () => {
    login();
    http.get('https://cdn.example.com/data.json').subscribe();
    const req = ctrl.expectOne('https://cdn.example.com/data.json');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('sends no Authorization header when anonymous', () => {
    http.get(`${API}/api/public/info`).subscribe();
    const req = ctrl.expectOne(`${API}/api/public/info`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('on 401 refreshes the token and retries the original request with the new token', () => {
    const oldToken = login();
    let result: unknown;
    http.get(`${API}/api/me`).subscribe(r => (result = r));

    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);

    const refresh = ctrl.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.body).toEqual({ refreshToken: 'rt-1' });
    refresh.flush(tokenResponse({ sub: 'carol', role: 'User', v: 2 }, 'rt-2'));

    const retry = ctrl.expectOne(`${API}/api/me`);
    const newToken = auth.getAccessToken()!;
    expect(newToken).not.toBe(oldToken);
    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    retry.flush({ name: 'Carol' });

    expect(result).toEqual({ name: 'Carol' });
    expect(storage.getItem(REFRESH_TOKEN_KEY)).toBe('rt-2'); // rotated token stored
  });

  it('concurrent 401s trigger exactly ONE refresh call and all requests are retried', () => {
    login();
    const results: unknown[] = [];
    const urls = ['/api/me', '/api/manager/team', '/api/finance/reports', '/files/report'];
    urls.forEach(u => http.get(API + u).subscribe(r => results.push(r)));

    // All four fail with 401 (token expired)
    urls.forEach(u => ctrl.expectOne(API + u).flush(null, unauthorized));

    const refreshCalls = ctrl.match(`${API}/auth/refresh`);
    expect(refreshCalls.length).toBe(1);
    refreshCalls[0].flush(tokenResponse({ sub: 'carol', role: 'User', v: 2 }, 'rt-2'));

    const newToken = auth.getAccessToken();
    urls.forEach(u => {
      const retry = ctrl.expectOne(API + u);
      expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
      retry.flush({ ok: u });
    });

    expect(results.length).toBe(4);
    expect(auth.refreshCount).toBe(1);
  });

  it('a 401 arriving after another request already refreshed retries with the new token without refreshing again', () => {
    login();
    http.get(`${API}/api/a`).subscribe();
    http.get(`${API}/api/b`).subscribe();

    ctrl.expectOne(`${API}/api/a`).flush(null, unauthorized);
    ctrl.expectOne(`${API}/auth/refresh`).flush(tokenResponse({ sub: 'carol', role: 'User', v: 2 }, 'rt-2'));
    ctrl.expectOne(`${API}/api/a`).flush({});

    // /api/b was sent with the OLD token and only now fails
    ctrl.expectOne(`${API}/api/b`).flush(null, unauthorized);
    ctrl.expectNone(`${API}/auth/refresh`);
    const retryB = ctrl.expectOne(`${API}/api/b`);
    expect(retryB.request.headers.get('Authorization')).toBe(`Bearer ${auth.getAccessToken()}`);
    retryB.flush({});
    expect(auth.refreshCount).toBe(1);
  });

  it('when the refresh fails: logs out, navigates to /login and surfaces the original 401', () => {
    login();
    let error: HttpErrorResponse | undefined;
    http.get(`${API}/api/me`).subscribe({ error: e => (error = e) });

    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);
    ctrl.expectOne(`${API}/auth/refresh`).flush({ title: 'Refresh token reuse detected.' }, unauthorized);

    expect(error?.status).toBe(401);
    expect(error?.url).toBe(`${API}/api/me`);
    expect(auth.isLoggedIn()).toBeFalse();
    expect(storage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], jasmine.objectContaining({ queryParams: jasmine.objectContaining({ reason: 'expired' }) }));
  });

  it('does not loop: a retried request that 401s again is not refreshed a second time', () => {
    login();
    let error: HttpErrorResponse | undefined;
    http.get(`${API}/api/me`).subscribe({ error: e => (error = e) });
    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);
    ctrl.expectOne(`${API}/auth/refresh`).flush(tokenResponse({ sub: 'carol', role: 'User', v: 2 }, 'rt-2'));
    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);
    ctrl.expectNone(`${API}/auth/refresh`);
    expect(error?.status).toBe(401);
  });

  it('never tries to refresh for /auth/* endpoints (a failed login is just a 401)', () => {
    let error: HttpErrorResponse | undefined;
    auth.login('alice', 'wrong').subscribe({ error: e => (error = e) });
    ctrl.expectOne(`${API}/auth/login`).flush({ title: 'Invalid username or password.' }, unauthorized);
    ctrl.expectNone(`${API}/auth/refresh`);
    expect(error?.status).toBe(401);
  });

  it('honours the SKIP_TOKEN_REFRESH context token', () => {
    login();
    let status = 0;
    http
      .get(`${API}/api/me`, { context: new HttpContext().set(SKIP_TOKEN_REFRESH, true) })
      .subscribe({ error: (e: HttpErrorResponse) => (status = e.status) });
    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);
    ctrl.expectNone(`${API}/auth/refresh`);
    expect(status).toBe(401);
  });

  it('without a refresh token a 401 is passed through', () => {
    let status = 0;
    http.get(`${API}/api/me`).subscribe({ error: (e: HttpErrorResponse) => (status = e.status) });
    ctrl.expectOne(`${API}/api/me`).flush(null, unauthorized);
    ctrl.expectNone(`${API}/auth/refresh`);
    expect(status).toBe(401);
  });
});
