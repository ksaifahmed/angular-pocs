import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { fakeBackendInterceptor } from './fake-backend';
import { User } from './models';

describe('fakeBackendInterceptor (mock backend used by the running app)', () => {
  let http: HttpClient;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([fakeBackendInterceptor])),
      ],
    });
    http = TestBed.inject(HttpClient);
  });

  it('serves users and filters by q', async () => {
    expect((await firstValueFrom(http.get<User>('/api/users/2'))).name).toBe('Alan Turing');
    const filtered = await firstValueFrom(http.get<User[]>('/api/users', { params: { q: 'grace' } }));
    expect(filtered.map((u) => u.id)).toEqual([3]);
  });

  it('returns 404 for unknown users', async () => {
    try {
      await firstValueFrom(http.get('/api/users/99'));
      fail('expected 404');
    } catch (e) {
      expect((e as HttpErrorResponse).status).toBe(404);
    }
  });
});
