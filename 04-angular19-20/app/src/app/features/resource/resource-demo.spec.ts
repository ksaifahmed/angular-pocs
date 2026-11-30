import { provideZonelessChangeDetection, resource, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of } from 'rxjs';
import { ResourceDemo } from './resource-demo';
import { UserApi } from '../../data/user-api';
import { Post, User } from '../../data/models';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (v: T) => void;
  reject: (e: unknown) => void;
}
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Controllable fake for UserApi. */
class FakeUserApi {
  readonly userCalls: Array<{ id: number; signal?: AbortSignal; d: Deferred<User> }> = [];
  readonly postStreams = new Map<number, Subject<Post[]>>();
  /**
   * 'auto': posts emit immediately. A still-loading resource keeps the app "unstable"
   * (it registers a PendingTask), so fixture.whenStable() would wait for it forever.
   */
  postsMode: 'auto' | 'manual' = 'auto';

  getUser(id: number, signal?: AbortSignal) {
    const d = deferred<User>();
    this.userCalls.push({ id, signal, d });
    return d.promise;
  }
  getPosts$(userId: number): Observable<Post[]> {
    if (this.postsMode === 'auto') {
      return of([]);
    }
    const s = new Subject<Post[]>();
    this.postStreams.set(userId, s);
    return s.asObservable();
  }
}

const ada: User = { id: 1, name: 'Ada', role: 'admin' };
const alan: User = { id: 2, name: 'Alan', role: 'dev' };

describe('resource() / rxResource() (experimental in v19 and v20)', () => {
  let api: FakeUserApi;

  beforeEach(() => {
    api = new FakeUserApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: UserApi, useValue: api }],
    });
  });

  it('goes loading -> resolved and renders the value', async () => {
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();

    expect(cmp.user.status()).toBe('loading');
    expect(cmp.user.isLoading()).toBeTrue();
    expect(cmp.user.value()).toBeUndefined();
    expect(api.userCalls.length).toBe(1);

    api.userCalls[0].d.resolve(ada);
    await fixture.whenStable();

    expect(cmp.user.status()).toBe('resolved');
    expect(cmp.user.hasValue()).toBeTrue();
    expect(fixture.nativeElement.querySelector('[data-testid=user-name]').textContent).toBe('Ada');
  });

  it('goes to error state when the loader rejects', async () => {
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();

    api.userCalls[0].d.reject(new Error('User 1 not found'));
    await fixture.whenStable();

    expect(cmp.user.status()).toBe('error');
    expect(cmp.user.hasValue()).toBeFalse();
    expect((cmp.user.error() as Error).message).toBe('User 1 not found');
    // v20 behaviour: reading value() of a resource in error state throws
    expect(() => cmp.user.value()).toThrow();
    expect(fixture.nativeElement.querySelector('[data-testid=user-error]').textContent).toContain(
      'User 1 not found',
    );
  });

  it('re-runs the loader when params change and aborts the previous request', async () => {
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();
    api.userCalls[0].d.resolve(ada);
    await fixture.whenStable();

    cmp.userId.set(2);
    TestBed.tick();
    expect(cmp.user.status()).toBe('loading');
    expect(api.userCalls.map((c) => c.id)).toEqual([1, 2]);

    cmp.userId.set(3); // change again before 2 resolves
    TestBed.tick();
    expect(api.userCalls[1].signal!.aborted).toBeTrue();

    api.userCalls[2].d.resolve({ id: 3, name: 'Grace', role: 'qa' });
    await fixture.whenStable();
    expect(cmp.user.value()?.name).toBe('Grace');
  });

  it('reload() re-runs the loader with status "reloading" and keeps the old value', async () => {
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();
    api.userCalls[0].d.resolve(ada);
    await fixture.whenStable();

    expect(cmp.user.reload()).toBeTrue();
    TestBed.tick();
    expect(cmp.user.status()).toBe('reloading');
    expect(cmp.user.value()).toEqual(ada);

    api.userCalls[1].d.resolve({ ...ada, name: 'Ada v2' });
    await fixture.whenStable();
    expect(cmp.user.value()?.name).toBe('Ada v2');
  });

  it('set() puts the resource in "local" state', async () => {
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();
    api.userCalls[0].d.resolve(ada);
    await fixture.whenStable();

    cmp.user.set(alan);
    expect(cmp.user.status()).toBe('local');
    expect(cmp.user.value()).toEqual(alan);
  });

  it('rxResource subscribes to the stream for each params value and uses defaultValue', async () => {
    api.postsMode = 'manual';
    const fixture = TestBed.createComponent(ResourceDemo);
    const cmp = fixture.componentInstance;
    TestBed.tick();

    expect(cmp.posts.status()).toBe('loading');
    expect(cmp.posts.value()).toEqual([]); // defaultValue

    api.userCalls[0].d.resolve(ada); // the user resource must settle too, or whenStable() waits
    api.postStreams.get(1)!.next([{ id: 11, userId: 1, title: 'Engine' }]);
    await fixture.whenStable();
    expect(cmp.posts.status()).toBe('resolved');
    expect(cmp.posts.value().length).toBe(1);

    cmp.userId.set(2);
    TestBed.tick();
    expect(cmp.posts.status()).toBe('loading');
    api.userCalls[1].d.resolve(alan);
    api.postStreams.get(2)!.error(new Error('boom'));
    await fixture.whenStable();
    expect(cmp.posts.status()).toBe('error');
    expect(() => cmp.posts.value()).toThrow(); // even though defaultValue is []
    expect(fixture.nativeElement.querySelector('[data-testid=posts-error]')).not.toBeNull();
    // the previous subscription must be gone: emitting on the old stream changes nothing
    expect(api.postStreams.get(1)!.observed).toBeFalse();
  });

  it('a params function returning undefined keeps the resource idle', () => {
    TestBed.runInInjectionContext(() => {
      const id = signal<number | undefined>(undefined);
      let calls = 0;
      const r = resource({
        params: () => id(),
        loader: async ({ params }) => {
          calls++;
          return params * 2;
        },
      });
      TestBed.tick();
      expect(r.status()).toBe('idle');
      expect(calls).toBe(0);
    });
  });
});
