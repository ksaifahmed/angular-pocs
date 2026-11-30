import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { HasRoleDirective } from './has-role.directive';
import { AuthService } from './auth.service';
import { API_BASE_URL, TOKEN_STORAGE } from '../config';
import { API, MemoryStorage, tokenResponse } from '../../testing/test-helpers';

@Component({
  standalone: true,
  imports: [HasRoleDirective],
  template: `
    <span id="admin" *hasRole="'Admin'">admin-only</span>
    <span id="mgr" *hasRole="['Manager', 'Admin']; else denied">manager-or-admin</span>
    <ng-template #denied><span id="denied">no access</span></ng-template>
  `,
})
class HostComponent {}

describe('HasRoleDirective (*hasRole)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let auth: AuthService;
  let http: HttpTestingController;

  const q = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement | null;

  function loginAs(role: string) {
    auth.login('u', 'p').subscribe();
    http.expectOne(`${API}/auth/login`).flush(tokenResponse({ sub: 'u', role }));
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: TOKEN_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('renders nothing role-protected for anonymous users, but shows the else template', () => {
    expect(q('admin')).toBeNull();
    expect(q('mgr')).toBeNull();
    expect(q('denied')).not.toBeNull();
  });

  it('shows admin content for Admin', () => {
    loginAs('Admin');
    expect(q('admin')?.textContent).toContain('admin-only');
    expect(q('mgr')).not.toBeNull();
    expect(q('denied')).toBeNull();
  });

  it('shows manager content but hides admin content for Manager', () => {
    loginAs('Manager');
    expect(q('admin')).toBeNull();
    expect(q('mgr')).not.toBeNull();
  });

  it('hides everything for User and shows the else template', () => {
    loginAs('User');
    expect(q('admin')).toBeNull();
    expect(q('mgr')).toBeNull();
    expect(q('denied')).not.toBeNull();
  });

  it('reacts to logout', () => {
    loginAs('Admin');
    expect(q('admin')).not.toBeNull();
    auth.logout();
    http.expectOne(`${API}/auth/logout`).flush(null);
    fixture.detectChanges();
    expect(q('admin')).toBeNull();
    expect(q('denied')).not.toBeNull();
  });
});
