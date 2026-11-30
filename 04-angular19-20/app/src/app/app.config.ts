import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideClientHydration,
  withEventReplay,
  withIncrementalHydration,
} from '@angular/platform-browser';

import { routes } from './app.routes';
import { fakeBackendInterceptor } from './data/fake-backend';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // v20: zoneless (developer preview in 20.0, stable since 20.2). zone.js removed from polyfills.
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([fakeBackendInterceptor])),
    // v19: incremental hydration (developer preview in 19, stable in 20).
    // withIncrementalHydration() also enables event replay; withEventReplay() kept explicit for readability.
    provideClientHydration(withEventReplay(), withIncrementalHydration()),
  ],
};
