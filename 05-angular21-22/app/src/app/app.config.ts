import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { mockBackendInterceptor } from './core/mock-backend.interceptor';

// NOTE (v21+): no provideZonelessChangeDetection() and no zone.js polyfill here —
// zoneless is the default for new apps. NOTE (v22): no withFetch() — FetchBackend is the default.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([mockBackendInterceptor])),
  ],
};
