import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Post, User } from './models';

/**
 * Plain service used by the resource()/rxResource() demos.
 * - getUser() is Promise based (fits resource({ loader }))
 * - getPosts$() is Observable based (fits rxResource({ stream }))
 */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);

  getUser(id: number, abortSignal?: AbortSignal): Promise<User> {
    return new Promise<User>((resolve, reject) => {
      const sub = this.http.get<User>(`/api/users/${id}`).subscribe({
        next: resolve,
        error: (e) => reject(new Error(e?.error?.message ?? 'Request failed')),
      });
      // resource() aborts the previous request when params change -> cancel the HTTP call
      abortSignal?.addEventListener('abort', () => {
        sub.unsubscribe();
        reject(abortSignal.reason);
      });
    });
  }

  getPosts$(userId: number): Observable<Post[]> {
    return this.http.get<Post[]>(`/api/users/${userId}/posts`);
  }
}
