import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, Observable, of, throwError } from 'rxjs';

export interface User {
  id: number;
  name: string;
  email: string;
}

export const USERS: User[] = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
  { id: 2, name: 'Alan Turing', email: 'alan@example.com' },
  { id: 3, name: 'Grace Hopper', email: 'grace@example.com' },
];

export const TAKEN_USERNAMES = ['admin', 'root', 'angular'];

/** Latency used by the fake backend (ms). Tests use HttpTestingController instead. */
export const MOCK_LATENCY = 400;

/**
 * A tiny in-memory backend so the POC runs without a server.
 * Handles: GET /api/users, GET /api/users/:id, GET /api/username-available?u=...
 */
export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) {
    return next(req);
  }
  const ok = <T>(body: T): Observable<HttpResponse<T>> =>
    of(new HttpResponse({ status: 200, body })).pipe(delay(MOCK_LATENCY));
  const fail = (status: number, message: string) =>
    throwError(() => new HttpErrorResponse({ status, statusText: message, url: req.url })).pipe(delay(MOCK_LATENCY));

  if (url.pathname === '/api/users') {
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    return ok(USERS.filter((u) => u.name.toLowerCase().includes(q)));
  }
  const m = url.pathname.match(/^\/api\/users\/(\d+)$/);
  if (m) {
    const user = USERS.find((u) => u.id === Number(m[1]));
    return user ? ok(user) : fail(404, 'User not found');
  }
  if (url.pathname === '/api/username-available') {
    const u = (url.searchParams.get('u') ?? '').toLowerCase();
    return ok({ available: !TAKEN_USERNAMES.includes(u) });
  }
  return fail(404, 'Unknown endpoint');
};
