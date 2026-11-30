import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { AuthService } from './core/auth/auth.service';
import { API_BASE_URL, TOKEN_STORAGE } from './core/config';
import { API, MemoryStorage, tokenResponse } from './testing/test-helpers';

describe('AppComponent (nav uses *hasRole)', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: new MemoryStorage() },
      ],
    }),
  );

  const links = (el: HTMLElement) => Array.from(el.querySelectorAll('header nav a')).map(a => a.textContent?.trim());

  it('shows only public links for anonymous users', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(links(fixture.nativeElement)).toEqual(['Home', 'Products', 'Login']);
  });

  it('shows Reports for a Manager but not Admin', () => {
    const fixture = TestBed.createComponent(AppComponent);
    TestBed.inject(AuthService).login('bob', 'bob123').subscribe();
    TestBed.inject(HttpTestingController).expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'bob', name: 'Bob', role: 'Manager' }));
    fixture.detectChanges();
    const l = links(fixture.nativeElement);
    expect(l).toContain('Reports');
    expect(l).not.toContain('Admin');
    expect(fixture.nativeElement.querySelector('.user').textContent).toContain('Bob (Manager)');
  });
});
