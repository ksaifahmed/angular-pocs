import { ApplicationConfig, provideExperimentalZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';

/**
 * v18: the whole app runs WITHOUT zone.js.
 *  - `provideExperimentalZonelessChangeDetection()` (experimental in 18.x)
 *  - "zone.js" removed from the build `polyfills` in angular.json.
 * Change detection is scheduled by signals, template event listeners, markForCheck(), AsyncPipe, setInput().
 * (The v16-era default would be `provideZoneChangeDetection({ eventCoalescing: true })`.)
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideExperimentalZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
  ],
};
