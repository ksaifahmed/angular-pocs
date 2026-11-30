import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, resource, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { User } from '../../core/mock-backend.interceptor';

/**
 * resource / rxResource / httpResource: experimental in v19-v21, stable (@publicApi 22.0) in v22.
 */
@Component({
  selector: 'app-resources-demo',
  templateUrl: './resources-demo.html',
})
export class ResourcesDemo {
  private readonly http = inject(HttpClient);

  readonly userId = signal<number | undefined>(1);
  readonly query = signal('');

  /** 1. httpResource — reactive GET. Returning `undefined` from the URL fn => status 'idle'. */
  readonly user = httpResource<User>(() => {
    const id = this.userId();
    return id === undefined ? undefined : `/api/users/${id}`;
  });

  /** 2. resource() with chain(): waits for `user` to resolve and propagates loading/error states. */
  readonly greeting = resource({
    params: ({ chain }) => chain(this.user),
    loader: async ({ params: user }) => `Hello, ${user.name.split(' ')[0]}!`,
  });

  /** 3. rxResource — Observable-based loader (`stream`). */
  readonly users = rxResource({
    params: () => this.query(),
    stream: ({ params: q }) => this.http.get<User[]>(`/api/users?q=${encodeURIComponent(q)}`),
    defaultValue: [],
  });

  setUser(id: number | undefined) {
    this.userId.set(id);
  }
}
