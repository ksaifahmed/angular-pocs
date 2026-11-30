import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, delay, dematerialize, materialize, of, throwError } from 'rxjs';
import { Post, User } from './models';

/** In-memory data used by the fake backend (no real server needed - works in dev, prod and SSR). */
export const USERS: User[] = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com', role: 'admin' },
  { id: 2, name: 'Alan Turing', email: 'alan@example.com', role: 'dev' },
  { id: 3, name: 'Grace Hopper', role: 'qa' },
];

export const POSTS: Post[] = [
  { id: 11, userId: 1, title: 'Notes on the Analytical Engine' },
  { id: 12, userId: 1, title: 'Bernoulli numbers' },
  { id: 21, userId: 2, title: 'Computing Machinery and Intelligence' },
  { id: 31, userId: 3, title: 'The first bug' },
];

const LATENCY_MS = 400;

/**
 * Interceptor-based fake backend. Handles:
 *   GET /api/users            (optional ?q= filter)
 *   GET /api/users/:id        (404 for unknown ids)
 *   GET /api/users/:id/posts
 * Everything else is passed through.
 */
export const fakeBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const url = new URL(req.urlWithParams, 'http://fake.local');
  if (req.method !== 'GET' || !url.pathname.startsWith('/api/')) {
    return next(req);
  }

  const ok = <T>(body: T) => of(new HttpResponse({ status: 200, body, url: req.url }));
  const notFound = (message: string) =>
    throwError(
      () => new HttpErrorResponse({ status: 404, statusText: 'Not Found', error: { message }, url: req.url }),
    );

  let response$: Observable<HttpEvent<unknown>>;
  const parts = url.pathname.split('/').filter(Boolean); // ['api','users',':id','posts']

  if (parts[1] === 'users' && parts.length === 2) {
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    response$ = ok(USERS.filter((u) => u.name.toLowerCase().includes(q)));
  } else if (parts[1] === 'users' && parts.length >= 3) {
    const id = Number(parts[2]);
    const user = USERS.find((u) => u.id === id);
    if (!user) {
      response$ = notFound(`User ${parts[2]} not found`);
    } else if (parts[3] === 'posts') {
      response$ = ok(POSTS.filter((p) => p.userId === id));
    } else {
      response$ = ok(user);
    }
  } else {
    response$ = notFound(`No fake route for ${url.pathname}`);
  }

  // materialize/dematerialize so errors are delayed as well
  return response$.pipe(materialize(), delay(LATENCY_MS), dematerialize());
};
