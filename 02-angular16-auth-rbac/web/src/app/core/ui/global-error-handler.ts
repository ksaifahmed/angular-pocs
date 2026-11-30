import { ErrorHandler, Injectable, NgZone, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NotificationService } from './notification.service';

/**
 * Last line of defence for errors nobody handled (incl. HTTP errors from a subscribe() without an
 * error callback). HTTP status-specific UX (403 redirect, 5xx toast) lives in errorInterceptor.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly notify = inject(NotificationService);
  private readonly zone = inject(NgZone);

  handleError(error: unknown): void {
    const err = (error as { rejection?: unknown })?.rejection ?? error; // unwrap promise rejections
    console.error(err);
    if (err instanceof HttpErrorResponse) return; // already surfaced by errorInterceptor
    const message = err instanceof Error ? err.message : String(err);
    this.zone.run(() => this.notify.error(`Unexpected error: ${message}`));
  }
}
