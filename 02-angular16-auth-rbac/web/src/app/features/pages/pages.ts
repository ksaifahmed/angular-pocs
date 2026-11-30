import { AsyncPipe, DatePipe, JsonPipe, NgFor, NgIf } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { HasRoleDirective } from '../../core/auth/has-role.directive';
import { API_BASE_URL } from '../../core/config';
import { SKIP_GLOBAL_ERROR_HANDLING } from '../../core/http/error.interceptor';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, NgIf],
  template: `
    <h2>Login</h2>
    <p *ngIf="reason === 'expired'" class="error">Your session expired. Please log in again.</p>
    <p *ngIf="returnUrl" class="hint">You'll be sent back to <code>{{ returnUrl }}</code>.</p>
    <form (ngSubmit)="submit()" class="login">
      <label>Username <input name="username" [(ngModel)]="username" /></label>
      <label>Password <input name="password" type="password" [(ngModel)]="password" /></label>
      <button type="submit">Login</button>
      <p *ngIf="error" class="error">{{ error }}</p>
    </form>
    <div class="row">
      <button type="button" (click)="quick('alice')">alice (Admin)</button>
      <button type="button" (click)="quick('bob')">bob (Manager)</button>
      <button type="button" (click)="quick('carol')">carol (User)</button>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?returnUrl= and ?reason= bound via withComponentInputBinding() */
  @Input() returnUrl?: string;
  @Input() reason?: string;

  username = '';
  password = '';
  error?: string;

  quick(user: string): void {
    this.username = user;
    this.password = `${user}123`;
    this.submit();
  }

  submit(): void {
    this.error = undefined;
    this.auth.login(this.username, this.password).subscribe({
      // Only allow app-relative return URLs (avoid open redirects like ?returnUrl=https://evil).
      next: () => this.router.navigateByUrl(this.returnUrl?.startsWith('/') && !this.returnUrl.startsWith('//') ? this.returnUrl : '/dashboard'),
      error: (e: HttpErrorResponse) => (this.error = e.error?.title ?? 'Login failed'),
    });
  }
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, JsonPipe, DatePipe, HasRoleDirective],
  template: `
    <h2>Dashboard (authGuard)</h2>
    <ng-container *ngIf="auth.user() as u">
      <p>Hello <b>{{ u.name }}</b> - roles: <code>{{ u.roles.join(', ') }}</code>, department <code>{{ u.department }}</code></p>
      <p class="hint">Access token expires at {{ u.expiresAt | date: 'HH:mm:ss' }} (30 s in Development). After that the next API
        call gets a 401, the interceptor refreshes once and retries. Refresh calls so far: <b>{{ auth.refreshCount }}</b></p>
    </ng-container>
    <div class="row">
      <button (click)="loadMe()">GET /api/me</button>
      <button (click)="parallel()">5 parallel calls (one refresh if expired)</button>
    </div>
    <pre>{{ result | json }}</pre>
    <p *hasRole="'Admin'; else notAdmin" class="ok">*hasRole="'Admin'": you see admin-only UI.</p>
    <ng-template #notAdmin><p class="hint">*hasRole else-template: you are not an Admin.</p></ng-template>
  `,
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  result: unknown;

  loadMe(): void {
    this.http.get(`${this.api}/api/me`).subscribe(r => (this.result = r));
  }

  parallel(): void {
    const results: unknown[] = [];
    for (let i = 0; i < 5; i++) {
      this.http.get(`${this.api}/api/me`).subscribe(r => {
        results.push(r);
        this.result = { completed: results.length, refreshCallsTotal: this.auth.refreshCount };
      });
    }
  }
}

interface ProbeResult {
  label: string;
  url: string;
  status?: number;
  body?: unknown;
}

/** Calls every API endpoint regardless of the user's roles -> proves the API enforces authorization. */
@Component({
  selector: 'app-security-demo',
  standalone: true,
  imports: [NgFor, NgIf, JsonPipe],
  template: `
    <h2>Security demo: "what if the UI guard is bypassed?"</h2>
    <p class="hint">These buttons call protected endpoints directly, ignoring UI guards (like a user with DevTools or curl would).
      The requests use the SKIP_GLOBAL_ERROR_HANDLING context token so the 403 is shown here instead of redirecting.</p>
    <button (click)="probeAll()">Call all endpoints</button>
    <button (click)="callAdminWithRedirect()">Call /api/admin/stats with normal handling (403 -> /access-denied)</button>
    <table>
      <tr *ngFor="let r of results">
        <td>{{ r.label }}</td><td><code>{{ r.url }}</code></td>
        <td [class.ok]="r.status === 200" [class.error]="r.status !== 200">{{ r.status ?? '...' }}</td>
        <td><code>{{ r.body | json }}</code></td>
      </tr>
    </table>
  `,
})
export class SecurityDemoComponent {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  results: ProbeResult[] = [];

  probeAll(): void {
    this.results = [
      { label: 'Anonymous', url: '/api/public/info' },
      { label: 'Authenticated', url: '/api/me' },
      { label: 'Role Admin', url: '/api/admin/stats' },
      { label: 'Policy ManagerOrAdmin', url: '/api/manager/team' },
      { label: 'Policy FinanceDepartment (claim)', url: '/api/finance/reports' },
    ];
    for (const r of this.results) {
      this.http
        .get(this.api + r.url, { context: new HttpContext().set(SKIP_GLOBAL_ERROR_HANDLING, true) })
        .subscribe({
          next: body => Object.assign(r, { status: 200, body }),
          error: (e: HttpErrorResponse) => Object.assign(r, { status: e.status, body: e.error }),
        });
    }
  }

  callAdminWithRedirect(): void {
    this.http.get(`${this.api}/api/admin/stats`).subscribe({ error: () => void 0 });
  }
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [AsyncPipe, JsonPipe],
  template: `
    <h2>Reports (roleGuard, data.roles = Manager, Admin)</h2>
    <pre>GET /api/manager/team -> {{ team$ | async | json }}</pre>
  `,
})
export class ReportsComponent {
  team$ = inject(HttpClient).get(`${inject(API_BASE_URL)}/api/manager/team`);
}

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [NgIf, RouterLink],
  template: `
    <h2>Access denied (403)</h2>
    <p>You are signed in but not allowed to see <code>{{ from || 'this page' }}</code>.</p>
    <p *ngIf="required">Required role(s): <code>{{ required }}</code></p>
    <p *ngIf="api">The API refused <code>{{ api }}</code> with 403.</p>
    <a routerLink="/dashboard">Back to dashboard</a>
  `,
})
export class AccessDeniedComponent {
  @Input() from?: string;
  @Input() required?: string;
  @Input() api?: string;
}

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `<h2>404 - page not found</h2><p>Wildcard route <code>**</code> matched.</p><a routerLink="/">Home</a>`,
})
export class NotFoundComponent {}
