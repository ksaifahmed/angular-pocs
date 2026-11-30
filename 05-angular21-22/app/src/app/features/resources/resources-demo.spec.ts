import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { sleep, text } from '../../../testing/dom';
import { USERS } from '../../core/mock-backend.interceptor';
import { ResourcesDemo } from './resources-demo';

describe('Resources: httpResource / resource+chain / rxResource', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // NOTE: we don't `await fixture.whenStable()` before flushing: a loading resource keeps the app
  // "unstable" (PendingTasks), so whenStable() would only resolve after the requests are flushed.

  /** The list (rxResource) fires immediately too — answer it so `verify()` passes. */
  function flushUsersList(q = '') {
    http.expectOne(`/api/users?q=${q}`).flush(USERS);
  }

  async function settle(fixture: { whenStable(): Promise<unknown> }) {
    await sleep(0);
    TestBed.tick();
    await fixture.whenStable();
  }

  it('httpResource: loading -> resolved, exposes value, statusCode and headers', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    const cmp = fixture.componentInstance;
    expect(cmp.user.status()).toBe('loading');
    expect(cmp.user.isLoading()).toBe(true);

    const req = http.expectOne('/api/users/1');
    expect(req.request.method).toBe('GET');
    req.flush(USERS[0], { headers: { 'x-demo': 'yes' } });
    flushUsersList();
    await settle(fixture);

    expect(cmp.user.status()).toBe('resolved');
    expect(cmp.user.value()?.name).toBe('Ada Lovelace');
    expect(cmp.user.statusCode()).toBe(200);
    expect(cmp.user.headers()?.get('x-demo')).toBe('yes');
    expect(text(fixture, '#user-name')).toContain('Ada Lovelace');
  });

  it('httpResource: error state on 404 and hasValue() is false', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    http.expectOne('/api/users/1').flush(USERS[0]);
    flushUsersList();
    await settle(fixture);

    fixture.componentInstance.setUser(99);
    TestBed.tick();
    http.expectOne('/api/users/99').flush('nope', { status: 404, statusText: 'Not Found' });
    await settle(fixture);

    const user = fixture.componentInstance.user;
    expect(user.status()).toBe('error');
    expect(user.hasValue()).toBe(false);
    expect(user.statusCode()).toBe(404);
    expect(text(fixture, '#user-error')).toContain('Error');
  });

  it('httpResource: returning undefined from the URL function => idle, no request', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    http.expectOne('/api/users/1').flush(USERS[0]);
    flushUsersList();
    fixture.componentInstance.setUser(undefined);
    await settle(fixture);
    expect(fixture.componentInstance.user.status()).toBe('idle');
    http.expectNone((r) => r.url.startsWith('/api/users/'));
    expect(text(fixture, '#user-idle')).toBe('No user selected');
  });

  it('resource + chain(): waits for the upstream httpResource and propagates its state', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    const cmp = fixture.componentInstance;
    expect(cmp.greeting.status()).toBe('loading'); // upstream is loading
    http.expectOne('/api/users/1').flush(USERS[0]);
    flushUsersList();
    await settle(fixture);
    expect(cmp.greeting.status()).toBe('resolved');
    expect(cmp.greeting.value()).toBe('Hello, Ada!');

    cmp.setUser(undefined); // upstream idle -> downstream idle
    await settle(fixture);
    expect(cmp.greeting.status()).toBe('idle');
  });

  it('reload() re-issues the request (status "reloading" keeps the previous value)', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    const cmp = fixture.componentInstance;
    http.expectOne('/api/users/1').flush(USERS[0]);
    flushUsersList();
    await settle(fixture);

    expect(cmp.user.reload()).toBe(true);
    TestBed.tick();
    expect(cmp.user.status()).toBe('reloading');
    expect(cmp.user.value()?.name).toBe('Ada Lovelace');
    http.expectOne('/api/users/1').flush({ ...USERS[0], name: 'Ada King' });
    await settle(fixture);
    expect(cmp.user.value()?.name).toBe('Ada King');
  });

  it('rxResource: Observable-based stream with defaultValue, re-runs when params change', async () => {
    const fixture = TestBed.createComponent(ResourcesDemo);
    TestBed.tick();
    const cmp = fixture.componentInstance;
    expect(cmp.users.value()).toEqual([]); // defaultValue while loading
    http.expectOne('/api/users/1').flush(USERS[0]);
    flushUsersList();
    await settle(fixture);
    expect(cmp.users.value().length).toBe(3);

    cmp.query.set('grace');
    TestBed.tick();
    http.expectOne('/api/users?q=grace').flush([USERS[2]]);
    await settle(fixture);
    expect(cmp.users.value().map((u) => u.name)).toEqual(['Grace Hopper']);
  });
});
