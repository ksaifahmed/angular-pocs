import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { UserApi } from '../../data/user-api';

/**
 * resource() / rxResource() - introduced v19 (experimental), still experimental in v20.
 * v20 renamed: `request` -> `params`, rxResource `loader` -> `stream`.
 */
@Component({
  selector: 'app-resource-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>resource() and rxResource()</h2>
      <div class="card">
        User id:
        @for (id of [1, 2, 3, 99]; track id) {
          <button (click)="userId.set(id)" [disabled]="userId() === id">{{ id }}</button>
        }
        <button (click)="user.reload()">reload()</button>
        <button (click)="user.set({ id: 0, name: 'Local override', role: 'dev' })">set() local</button>
      </div>

      <div class="card">
        <h3>resource({{ '{' }} params, loader {{ '}' }}) - Promise based</h3>
        <p>status: <span class="status" data-testid="user-status">{{ user.status() }}</span>
           isLoading: {{ user.isLoading() }}</p>
        @if (user.hasValue()) {
          <p data-testid="user-name">{{ user.value().name }}</p>
        } @else if (user.error()) {
          <p class="error" data-testid="user-error">{{ errorMessage() }}</p>
        } @else {
          <p>Loading...</p>
        }
      </div>

      <div class="card">
        <h3>rxResource({{ '{' }} params, stream {{ '}' }}) - Observable based</h3>
        <p>status: <span class="status" data-testid="posts-status">{{ posts.status() }}</span></p>
        <!-- v20: value() THROWS while the resource is in 'error' state, even with a defaultValue,
             so check error() (or hasValue()) before reading value(). -->
        @if (posts.error()) {
          <p class="error" data-testid="posts-error">Could not load posts</p>
        } @else {
          <ul>
            @for (p of posts.value(); track p.id) {
              <li>{{ p.title }}</li>
            } @empty {
              <li>No posts</li>
            }
          </ul>
        }
      </div>
    </section>
  `,
})
export class ResourceDemo {
  private readonly api = inject(UserApi);

  readonly userId = signal(1);

  /** Loader re-runs whenever params() changes; previous call is aborted via abortSignal. */
  readonly user = resource({
    params: () => ({ id: this.userId() }),
    loader: ({ params, abortSignal }) => this.api.getUser(params.id, abortSignal),
  });

  /** Observable flavour. defaultValue avoids `undefined` while loading / on error. */
  readonly posts = rxResource({
    params: () => this.userId(),
    stream: ({ params }) => this.api.getPosts$(params),
    defaultValue: [],
  });

  readonly errorMessage = computed(() => {
    const e = this.user.error();
    return e instanceof Error ? e.message : String(e ?? '');
  });
}
