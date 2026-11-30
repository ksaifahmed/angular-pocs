import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { API_BASE_URL, TOKEN_STORAGE } from './core/config';
import { AuthService } from './core/auth/auth.service';
import { ProductDetailComponent } from './features/products/product-detail.component';
import { ProductListComponent } from './features/products/product-list.component';
import { AccessDeniedComponent, LoginComponent, NotFoundComponent } from './features/pages/pages';
import { API, MemoryStorage, tokenResponse } from './testing/test-helpers';

describe('app routes (RouterTestingHarness + withComponentInputBinding)', () => {
  let harness: RouterTestingHarness;
  let ctrl: HttpTestingController;
  let router: Router;

  const product = { id: 3, name: 'Noise-cancelling Headset', category: 'audio', price: 199, description: 'ANC' };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => ctrl.verify());

  /** Lazy routes + resolvers resolve asynchronously; flush HTTP when the request shows up. */
  async function waitForRequest(url: string) {
    for (let i = 0; i < 50; i++) {
      const found = ctrl.match(url);
      if (found.length) return found[0];
      await new Promise(r => setTimeout(r, 10));
    }
    throw new Error('request not made: ' + url);
  }

  function login(role: string) {
    TestBed.inject(AuthService).login('u', 'p').subscribe();
    ctrl.expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'u', role }));
  }

  it('binds :id, the resolved product and ?tab to @Input()s of the lazy child component', async () => {
    const nav = harness.navigateByUrl('/products/3?tab=specs');
    (await waitForRequest(`${API}/api/products/3`)).flush(product);
    const cmp = await nav;

    expect(cmp).toBeInstanceOf(ProductDetailComponent);
    const detail = cmp as ProductDetailComponent;
    expect(detail.id).toBe('3'); // path params are strings
    expect(detail.product).toEqual(product); // from resolve: { product }
    expect(detail.tab).toBe('specs'); // query param
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.tab-specs')).not.toBeNull();
  });

  it('binds query params on the list route and re-binds when only the query changes', async () => {
    const nav = harness.navigateByUrl('/products?sort=price');
    const list = (await nav) as ProductListComponent;
    expect(list).toBeInstanceOf(ProductListComponent);
    expect(list.sort).toBe('price');
    harness.detectChanges();
    ctrl.expectOne(`${API}/api/products?sort=price`).flush([product]);

    await harness.navigateByUrl('/products?sort=-price');
    expect(list.sort).toBe('-price'); // same instance, new input
    harness.detectChanges();
    ctrl.expectOne(`${API}/api/products?sort=-price`).flush([product]);
  });

  it('resolver 404 cancels the navigation and redirects to /products?missing=id', async () => {
    const nav = harness.navigateByUrl('/products/999');
    (await waitForRequest(`${API}/api/products/999`)).flush({ title: 'Product 999 not found.' }, { status: 404, statusText: 'Not Found' });
    await nav;
    // allow the redirect navigation to finish
    for (let i = 0; i < 20 && !router.url.startsWith('/products?'); i++) await new Promise(r => setTimeout(r, 10));
    expect(router.url).toBe('/products?missing=999');
    harness.detectChanges();
    ctrl.match(() => true).forEach(r => r.flush([]));
  });

  it('unknown URLs hit the ** wildcard (NotFound)', async () => {
    const cmp = await harness.navigateByUrl('/does/not/exist');
    expect(cmp).toBeInstanceOf(NotFoundComponent);
  });

  it('anonymous user opening /dashboard lands on /login with returnUrl bound to an input', async () => {
    const cmp = await harness.navigateByUrl('/dashboard');
    expect(router.url).toBe('/login?returnUrl=%2Fdashboard');
    expect(cmp).toBeInstanceOf(LoginComponent);
    expect((cmp as LoginComponent).returnUrl).toBe('/dashboard');
  });

  it('User opening /admin is stopped by canMatch -> /access-denied with bound inputs', async () => {
    login('User');
    const cmp = await harness.navigateByUrl('/admin');
    expect(router.url).toBe('/access-denied?from=%2Fadmin&required=Admin');
    expect(cmp).toBeInstanceOf(AccessDeniedComponent);
    expect((cmp as AccessDeniedComponent).required).toBe('Admin');
  });

  it('User opening /reports is stopped by roleGuard; Manager gets in', async () => {
    login('User');
    await harness.navigateByUrl('/reports');
    expect(router.url).toBe('/access-denied?from=%2Freports&required=Manager,Admin');

    login('Manager');
    await harness.navigateByUrl('/reports');
    expect(router.url).toBe('/reports');
    harness.detectChanges();
    ctrl.expectOne(`${API}/api/manager/team`).flush(['bob']);
  });

  it('Admin can open the lazy admin area and its child route', async () => {
    login('Admin');
    await harness.navigateByUrl('/admin/users');
    expect(router.url).toBe('/admin/users');
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Demo users');
  });
});
