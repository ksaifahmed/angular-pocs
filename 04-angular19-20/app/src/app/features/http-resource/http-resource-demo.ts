import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { User } from '../../data/models';

/** Runtime validation via `parse` (a schema library like Zod would normally be used here). */
export function parseUser(raw: unknown): User {
  const u = raw as Partial<User>;
  if (typeof u?.id !== 'number' || typeof u?.name !== 'string') {
    throw new Error('Invalid user payload');
  }
  return { id: u.id, name: u.name, email: u.email, role: u.role ?? 'dev' };
}

/**
 * httpResource() - introduced v19.2 (experimental), still experimental in v20.
 * A resource whose loader is an HttpClient request (goes through interceptors, HttpTestingController).
 */
@Component({
  selector: 'app-http-resource-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>httpResource()</h2>

      <div class="card">
        <h3>Reactive URL</h3>
        @for (id of [1, 2, 3, 42]; track id) {
          <button (click)="userId.set(id)" [disabled]="userId() === id">{{ id }}</button>
        }
        <p>status: <span class="status" data-testid="status">{{ user.status() }}</span>
          http: {{ user.statusCode() ?? '-' }}</p>
        @if (user.hasValue()) {
          <p data-testid="name">{{ user.value().name }} ({{ user.value().role }})</p>
        } @else if (user.error()) {
          <p class="error" data-testid="error">Could not load user {{ userId() }}</p>
        }
      </div>

      <div class="card">
        <h3>Request object + defaultValue; undefined request = idle</h3>
        <input #q placeholder="filter by name (empty = idle)" (input)="query.set(q.value)" />
        <p>status: <span class="status" data-testid="search-status">{{ search.status() }}</span></p>
        <ul>
          @for (u of search.value(); track u.id) {
            <li>{{ u.name }}</li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class HttpResourceDemo {
  readonly userId = signal(1);

  /** Shorthand: a reactive function returning the URL. `parse` validates the payload. */
  readonly user = httpResource(() => `/api/users/${this.userId()}`, { parse: parseUser });

  readonly query = signal('');

  /** Full request object; returning undefined keeps the resource idle (no request). */
  readonly search = httpResource<User[]>(
    () => (this.query() ? { url: '/api/users', method: 'GET', params: { q: this.query() } } : undefined),
    { defaultValue: [] },
  );
}
