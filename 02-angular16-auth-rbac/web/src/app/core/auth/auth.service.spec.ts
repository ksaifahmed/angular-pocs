import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, REFRESH_TOKEN_KEY } from './auth.service';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { API, MemoryStorage, tokenResponse } from '../../testing/test-helpers';

describe('AuthService', () => {
  let auth: AuthService;
  let ctrl: HttpTestingController;
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: storage },
      ],
    });
    auth = TestBed.inject(AuthService);
    ctrl = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });

  afterEach(() => ctrl.verify());

  it('login decodes the JWT into the current user (roles, department, expiry)', () => {
    auth.login('bob', 'bob123').subscribe();
    const req = ctrl.expectOne(`${API}/auth/login`);
    expect(req.request.body).toEqual({ username: 'bob', password: 'bob123' });
    req.flush(tokenResponse({ sub: 'bob', name: 'Bob Manager', role: 'Manager', department: 'finance' }, 'rt-bob'));

    const u = auth.currentUser!;
    expect(u.username).toBe('bob');
    expect(u.name).toBe('Bob Manager');
    expect(u.roles).toEqual(['Manager']);
    expect(u.department).toBe('finance');
    expect(u.expiresAt).toBeGreaterThan(Date.now());
    expect(auth.user()).toEqual(u); // signal view
    expect(auth.hasAnyRole(['Admin', 'Manager'])).toBeTrue();
    expect(auth.hasAnyRole(['Admin'])).toBeFalse();
    expect(storage.getItem(REFRESH_TOKEN_KEY)).toBe('rt-bob');
  });

  it('restoreSession (APP_INITIALIZER) silently refreshes when a refresh token is stored', () => {
    storage.setItem(REFRESH_TOKEN_KEY, 'rt-stored');
    let done = false;
    auth.restoreSession().subscribe({ complete: () => (done = true) });
    const req = ctrl.expectOne(`${API}/auth/refresh`);
    expect(req.request.body).toEqual({ refreshToken: 'rt-stored' });
    req.flush(tokenResponse({ sub: 'carol', role: 'User' }, 'rt-new'));
    expect(done).toBeTrue();
    expect(auth.isLoggedIn()).toBeTrue();
  });

  it('restoreSession completes (never errors) when the stored refresh token is rejected', () => {
    storage.setItem(REFRESH_TOKEN_KEY, 'rt-dead');
    let done = false;
    auth.restoreSession().subscribe({ complete: () => (done = true) });
    ctrl.expectOne(`${API}/auth/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(done).toBeTrue();
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('restoreSession does nothing without a refresh token', () => {
    auth.restoreSession().subscribe();
    ctrl.expectNone(`${API}/auth/refresh`);
  });

  it('logout revokes server side and clears the session', () => {
    auth.login('bob', 'bob123').subscribe();
    ctrl.expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'bob', role: 'Manager' }, 'rt-bob'));
    auth.logout();
    const req = ctrl.expectOne(`${API}/auth/logout`);
    expect(req.request.body).toEqual({ refreshToken: 'rt-bob' });
    req.flush(null);
    expect(auth.isLoggedIn()).toBeFalse();
    expect(auth.getAccessToken()).toBeNull();
    expect(storage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });
});
