import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

/** Wraps window.confirm so guards are testable (and replaceable with a dialog component). */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  confirm(message: string): Observable<boolean> {
    return of(window.confirm(message));
  }
}
