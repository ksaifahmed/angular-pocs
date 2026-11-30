import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpResourceDemo, parseUser } from './http-resource-demo';

describe('httpResource() (experimental, v19.2+)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function setup() {
    const fixture = TestBed.createComponent(HttpResourceDemo);
    TestBed.tick(); // let the resource issue its request
    return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('issues a GET for the reactive URL and exposes value / status / statusCode', async () => {
    const { fixture, cmp, el } = await setup();
    expect(cmp.user.status()).toBe('loading');

    const req = http.expectOne('/api/users/1');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 1, name: 'Ada Lovelace', role: 'admin' });
    await fixture.whenStable();

    expect(cmp.user.status()).toBe('resolved');
    expect(cmp.user.statusCode()).toBe(200);
    expect(el.querySelector('[data-testid=name]')!.textContent).toContain('Ada Lovelace');
  });

  it('re-requests when the URL signal changes', async () => {
    const { fixture, cmp } = await setup();
    http.expectOne('/api/users/1').flush({ id: 1, name: 'Ada', role: 'admin' });
    await fixture.whenStable();

    cmp.userId.set(2);
    TestBed.tick();
    http.expectOne('/api/users/2').flush({ id: 2, name: 'Alan', role: 'dev' });
    await fixture.whenStable();
    expect(cmp.user.value()?.name).toBe('Alan');
  });

  it('cancels the in-flight request when the URL changes before it completes', async () => {
    const { cmp } = await setup();
    const first = http.expectOne('/api/users/1');
    cmp.userId.set(3);
    TestBed.tick();
    expect(first.cancelled).toBeTrue();
    http.expectOne('/api/users/3').flush({ id: 3, name: 'Grace', role: 'qa' });
  });

  it('maps an HTTP error to the error state', async () => {
    const { fixture, cmp, el } = await setup();
    http.expectOne('/api/users/1').flush({ message: 'nope' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(cmp.user.status()).toBe('error');
    expect(cmp.user.statusCode()).toBe(404);
    expect(el.querySelector('[data-testid=error]')).not.toBeNull();
  });

  it('runs `parse` and turns validation failures into errors', async () => {
    const { fixture, cmp } = await setup();
    http.expectOne('/api/users/1').flush({ id: 'not-a-number' });
    await fixture.whenStable();
    expect(cmp.user.status()).toBe('error');
    expect((cmp.user.error() as Error).message).toBe('Invalid user payload');
  });

  it('stays idle while the request function returns undefined, then sends params', async () => {
    const { fixture, cmp } = await setup();
    http.expectOne('/api/users/1').flush({ id: 1, name: 'Ada', role: 'admin' });

    expect(cmp.search.status()).toBe('idle');
    expect(cmp.search.value()).toEqual([]); // defaultValue

    cmp.query.set('al');
    TestBed.tick();
    const req = http.expectOne((r) => r.url === '/api/users');
    expect(req.request.params.get('q')).toBe('al');
    req.flush([{ id: 2, name: 'Alan', role: 'dev' }]);
    await fixture.whenStable();
    expect(cmp.search.value().length).toBe(1);
  });

  it('parseUser fills defaults', () => {
    expect(parseUser({ id: 5, name: 'X' })).toEqual({ id: 5, name: 'X', email: undefined, role: 'dev' });
  });
});
