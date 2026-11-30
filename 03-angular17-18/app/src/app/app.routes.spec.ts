import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { legacySignalsRedirect, routes } from './app.routes';

describe('routes: redirectTo as a function (v18)', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding())] });
    router = TestBed.inject(Router);
  });

  it('the redirect function runs in an injection context and returns a UrlTree', () => {
    const tree = TestBed.runInInjectionContext(() => legacySignalsRedirect({ queryParams: { tab: 'queries' } }));
    expect(tree instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(tree)).toBe('/signals?tab=queries');
  });

  it('navigating to /old-signals?tab=queries lands on /signals and keeps the query param', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/old-signals?tab=queries');
    expect(router.url).toBe('/signals?tab=queries');
    // and withComponentInputBinding pushes ?tab into the signal input()
    expect(harness.routeNativeElement?.querySelector('.tab')?.textContent).toBe('queries');
  });

  it('unknown tab values are normalised by the function', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/old-signals?tab=whatever');
    expect(router.url).toBe('/signals?tab=inputs');
  });

  it('wildcard redirect function receives the unmatched url segments', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/does/not/exist');
    const tree = router.parseUrl(router.url);
    expect(tree.root.children['primary'].segments.map((s) => s.path)).toEqual(['control-flow']);
    expect(tree.queryParams['from']).toBe('does/not/exist');
  });

  it('classic string redirect with a :param still works', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/legacy/defer');
    expect(router.url).toBe('/defer');
  });
});
