import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { errorInterceptor, SKIP_GLOBAL_ERROR_HANDLING } from './error.interceptor';
import { authInterceptor } from './auth.interceptor';
import { NotificationService } from '../ui/notification.service';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { API, MemoryStorage } from '../../testing/test-helpers';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let router: Router;
  let notify: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    notify = TestBed.inject(NotificationService);
    spyOn(router, 'navigate').and.resolveTo(true);
    spyOn(notify, 'error');
  });

  afterEach(() => ctrl.verify());

  it('403 -> navigates to /access-denied and still rethrows to the caller', () => {
    let status = 0;
    http.get(`${API}/api/admin/stats`).subscribe({ error: e => (status = e.status) });
    ctrl.expectOne(`${API}/api/admin/stats`).flush(null, { status: 403, statusText: 'Forbidden' });

    expect(router.navigate).toHaveBeenCalledWith(['/access-denied'], {
      queryParams: { from: '/', api: '/api/admin/stats' },
    });
    expect(status).toBe(403);
  });

  it('403 with SKIP_GLOBAL_ERROR_HANDLING does not redirect', () => {
    let status = 0;
    http
      .get(`${API}/api/admin/stats`, { context: new HttpContext().set(SKIP_GLOBAL_ERROR_HANDLING, true) })
      .subscribe({ error: e => (status = e.status) });
    ctrl.expectOne(`${API}/api/admin/stats`).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(status).toBe(403);
  });

  it('5xx -> error toast', () => {
    http.get(`${API}/api/me`).subscribe({ error: () => void 0 });
    ctrl.expectOne(`${API}/api/me`).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(notify.error).toHaveBeenCalledWith(jasmine.stringContaining('503'));
  });

  it('status 0 (network/CORS) -> error toast', () => {
    http.get(`${API}/api/me`).subscribe({ error: () => void 0 });
    ctrl.expectOne(`${API}/api/me`).error(new ProgressEvent('error'), { status: 0 });
    expect(notify.error).toHaveBeenCalledWith(jasmine.stringContaining('Network error'));
  });

  it('400/404 are left to the caller', () => {
    http.get(`${API}/api/products/9`).subscribe({ error: () => void 0 });
    ctrl.expectOne(`${API}/api/products/9`).flush({ title: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(notify.error).not.toHaveBeenCalled();
  });
});
