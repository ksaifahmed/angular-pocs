import { InjectionToken } from '@angular/core';

/** Base URL of the ASP.NET Core API. Injected (not hard-coded) so tests/environments can override it. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:5080',
});

/** Where the refresh token is persisted (demo: sessionStorage). See docs/03 for the trade-offs. */
export const TOKEN_STORAGE = new InjectionToken<Storage>('TOKEN_STORAGE', {
  providedIn: 'root',
  factory: () => sessionStorage,
});
