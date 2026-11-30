import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { isActive, provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ROUTER_DEMO_ROUTES } from './router.routes';

describe('Router: RouterLink browserUrl (v22) and isActive() (v21.1)', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'router', children: ROUTER_DEMO_ROUTES }], withComponentInputBinding()),
        provideLocationMocks(),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  const el = (sel: string) => {
    const e = (harness.routeNativeElement as HTMLElement).querySelector<HTMLElement>(sel);
    if (!e) throw new Error(sel);
    return e;
  };

  it('binds the :id route param to a signal input (withComponentInputBinding)', async () => {
    await harness.navigateByUrl('/router/users/1');
    expect(el('#user-detail').textContent).toContain('id 1');
  });

  it('isActive() returns a Signal<boolean> that follows navigation (subset vs exact)', async () => {
    const router = TestBed.inject(Router);
    const subset = TestBed.runInInjectionContext(() => isActive('/router/users', router));
    const exact = TestBed.runInInjectionContext(() => isActive('/router/users/1', router, { paths: 'exact' }));

    await harness.navigateByUrl('/router/users/1');
    expect(subset()).toBe(true);
    expect(exact()).toBe(true);
    expect(el('#user1-active').textContent).toBe('true');

    await harness.navigateByUrl('/router/users/3');
    expect(subset()).toBe(true);
    expect(exact()).toBe(false);
    expect(el('#user1-active').textContent).toBe('false');
    expect(el('#any-user-active').textContent).toBe('true');
  });

  it('<a [routerLink] [browserUrl]>: router state is /router/users/2, address bar shows /router/me', async () => {
    await harness.navigateByUrl('/router/users/1');
    const link = el('#link-masked') as HTMLAnchorElement;
    // the rendered href is still the real target
    expect(link.getAttribute('href')).toBe('/router/users/2');

    link.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/router/users/2');
    expect(TestBed.inject(Location).path()).toBe('/router/me');
    expect(el('#user-detail').textContent).toContain('id 2');
    expect(el('#router-url').textContent).toBe('/router/users/2');
    expect(el('#browser-path').textContent).toBe('/router/me');
  });

  it('deep-linking the masked URL resolves through the redirect', async () => {
    await harness.navigateByUrl('/router/me');
    expect(TestBed.inject(Router).url).toBe('/router/users/2');
  });
});
