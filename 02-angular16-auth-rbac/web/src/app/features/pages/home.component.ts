import { AsyncPipe, JsonPipe, NgIf } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { catchError, of } from 'rxjs';
import { API_BASE_URL } from '../../core/config';

/** Eagerly loaded (imported directly in app.routes.ts) - everything else is lazy. */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [AsyncPipe, JsonPipe, NgIf],
  template: `
    <h2>Welcome</h2>
    <p>Public page (anonymous). Log in as <b>alice</b>/alice123 (Admin), <b>bob</b>/bob123 (Manager, finance) or
      <b>carol</b>/carol123 (User).</p>
    <pre *ngIf="info$ | async as info">GET /api/public/info -> {{ info | json }}</pre>
  `,
})
export class HomeComponent {
  info$ = inject(HttpClient)
    .get(`${inject(API_BASE_URL)}/api/public/info`)
    .pipe(catchError(() => of({ error: 'API not reachable' })));
}
