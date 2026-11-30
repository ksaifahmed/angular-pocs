import { APP_INITIALIZER, ApplicationConfig, ErrorHandler, inject } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { GlobalErrorHandler } from './core/ui/global-error-handler';

export const appConfig: ApplicationConfig = {
  providers: [
    // Angular 16: route params, query params, data and resolver results -> component @Input()s.
    provideRouter(routes, withComponentInputBinding()),

    // Functional interceptors. Request order: error -> auth -> backend; responses unwind auth -> error.
    provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),

    { provide: ErrorHandler, useClass: GlobalErrorHandler },

    // After a reload the in-memory access token is gone: try a silent refresh before the first navigation,
    // so guards see the restored session.
    {
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: () => {
        const auth = inject(AuthService);
        return () => auth.restoreSession();
      },
    },
  ],
};
