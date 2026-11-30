import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { decodeJwtPayload, rolesFromPayload } from './jwt';

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
}

export interface CurrentUser {
  username: string;
  name: string;
  roles: string[];
  department?: string;
  /** access token expiry, ms since epoch */
  expiresAt: number;
}

export const REFRESH_TOKEN_KEY = 'poc.refreshToken';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBase = inject(API_BASE_URL);
  private readonly storage = inject(TOKEN_STORAGE);

  /** Access token lives in memory only (not readable by other tabs / not persisted). */
  private accessToken: string | null = null;

  private readonly userSubject = new BehaviorSubject<CurrentUser | null>(null);
  readonly user$ = this.userSubject.asObservable();
  /** Signal view for templates (Angular 16 signals interop). */
  readonly user = toSignal(this.user$, { requireSync: true });

  /** The single shared in-flight refresh. Concurrent 401s all subscribe to THIS observable. */
  private refreshInFlight$: Observable<string> | null = null;

  /** Number of /auth/refresh HTTP calls made (shown in the UI to prove de-duplication). */
  refreshCount = 0;

  get currentUser(): CurrentUser | null {
    return this.userSubject.value;
  }

  isLoggedIn(): boolean {
    return this.userSubject.value !== null;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  hasRefreshToken(): boolean {
    return !!this.storage.getItem(REFRESH_TOKEN_KEY);
  }

  hasAnyRole(roles: readonly string[] | null | undefined): boolean {
    if (!roles || roles.length === 0) return true;
    const mine = this.userSubject.value?.roles ?? [];
    return roles.some(r => mine.includes(r));
  }

  login(username: string, password: string): Observable<CurrentUser> {
    return this.http
      .post<TokenResponse>(`${this.apiBase}/auth/login`, { username, password })
      .pipe(map(res => this.setSession(res)));
  }

  /**
   * Returns a new access token. If a refresh is already running, returns the SAME observable,
   * so N concurrent 401s produce exactly ONE POST /auth/refresh. This also matters because the API
   * rotates refresh tokens with reuse detection: two parallel refreshes with the same token would
   * make the second one look like a replay and revoke the session.
   */
  refreshAccessToken(): Observable<string> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    const refreshToken = this.storage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) return throwError(() => new Error('No refresh token'));

    this.refreshCount++;
    this.refreshInFlight$ = this.http
      .post<TokenResponse>(`${this.apiBase}/auth/refresh`, { refreshToken })
      .pipe(
        tap(res => this.setSession(res)),
        map(res => res.accessToken),
        catchError(err => {
          // Runs once (shared), not once per waiting request.
          this.sessionExpired();
          return throwError(() => err);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  /** Used by APP_INITIALIZER: after a page reload the in-memory access token is gone; try to restore it. */
  restoreSession(): Observable<unknown> {
    if (!this.hasRefreshToken()) return of(null);
    return this.refreshAccessToken().pipe(catchError(() => of(null)));
  }

  logout(): void {
    const refreshToken = this.storage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      // Fire-and-forget server-side revocation.
      this.http.post(`${this.apiBase}/auth/logout`, { refreshToken }).subscribe({ error: () => void 0 });
    }
    this.clearSession();
    this.router.navigate(['/login']);
  }

  private sessionExpired(): void {
    this.clearSession();
    this.router.navigate(['/login'], { queryParams: { reason: 'expired', returnUrl: this.router.url } });
  }

  private setSession(res: TokenResponse): CurrentUser {
    const payload = decodeJwtPayload(res.accessToken);
    const user: CurrentUser = {
      username: payload?.sub ?? '',
      name: payload?.name ?? payload?.sub ?? '',
      roles: rolesFromPayload(payload),
      department: payload?.department,
      expiresAt: (payload?.exp ?? 0) * 1000,
    };
    this.accessToken = res.accessToken;
    this.storage.setItem(REFRESH_TOKEN_KEY, res.refreshToken);
    this.userSubject.next(user);
    return user;
  }

  private clearSession(): void {
    this.accessToken = null;
    this.storage.removeItem(REFRESH_TOKEN_KEY);
    this.userSubject.next(null);
  }
}
