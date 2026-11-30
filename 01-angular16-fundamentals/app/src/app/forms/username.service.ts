import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

/** Fake backend: answers "is this username taken?" after a delay. */
@Injectable({ providedIn: 'root' })
export class UsernameService {
  static readonly LATENCY_MS = 500;
  private readonly taken = ['admin', 'root', 'angular'];

  isTaken(username: string): Observable<boolean> {
    return of(this.taken.includes(username.trim().toLowerCase())).pipe(delay(UsernameService.LATENCY_MS));
  }
}
