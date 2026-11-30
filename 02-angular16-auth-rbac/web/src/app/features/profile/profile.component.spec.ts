import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProfileComponent } from './profile.component';
import { API_BASE_URL } from '../../core/config';
import { API } from '../../testing/test-helpers';

describe('ProfileComponent (server-side validation)', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let cmp: ProfileComponent;
  let ctrl: HttpTestingController;

  const fieldError = (name: string) =>
    (fixture.nativeElement.querySelector(`.field-error[data-field="${name}"]`) as HTMLElement | null)?.textContent?.trim();

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: API }],
    });
    fixture = TestBed.createComponent(ProfileComponent);
    cmp = fixture.componentInstance;
    ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => ctrl.verify());

  it('does not call the API while client validation fails (unless bypassed)', () => {
    cmp.submit();
    ctrl.expectNone(`${API}/api/profile`);
    fixture.detectChanges();
    expect(fieldError('displayName')).toContain('client-side');
  });

  it('maps a 400 ValidationProblemDetails onto the controls and shows form-level errors', () => {
    cmp.form.setValue({ displayName: 'Bob', email: 'taken@example.com', age: 12, website: 'ftp://x' });
    cmp.submit();

    const req = ctrl.expectOne(`${API}/api/profile`);
    expect(req.request.method).toBe('POST');
    req.flush(
      {
        title: 'One or more validation errors occurred.',
        status: 400,
        errors: {
          email: ['This email is already registered.'],
          age: ['Age must be between 18 and 120.'],
          website: ['Website must be an absolute http(s) URL.'],
          '': ['Display name and email local part must differ.'],
        },
      },
      { status: 400, statusText: 'Bad Request', headers: { 'Content-Type': 'application/problem+json' } },
    );
    fixture.detectChanges();

    expect(fieldError('email')).toBe('This email is already registered.');
    expect(fieldError('age')).toBe('Age must be between 18 and 120.');
    expect(fieldError('website')).toBe('Website must be an absolute http(s) URL.');
    expect(fixture.nativeElement.querySelector('.form-errors')?.textContent).toContain('must differ');
    expect(cmp.form.controls.email.hasError('server')).toBeTrue();
  });

  it('bypass mode sends client-invalid data so the server errors are visible', () => {
    cmp.bypassClient = true;
    cmp.submit();
    ctrl
      .expectOne(`${API}/api/profile`)
      .flush({ status: 400, errors: { displayName: ['Display name is required.'] } }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fieldError('displayName')).toBe('Display name is required.');
  });

  it('reports unsaved changes for the CanDeactivate guard until saved', () => {
    expect(cmp.hasUnsavedChanges()).toBeFalse();
    cmp.form.controls.displayName.setValue('Bobby');
    cmp.form.markAsDirty();
    expect(cmp.hasUnsavedChanges()).toBeTrue();

    cmp.form.setValue({ displayName: 'Bobby', email: 'bob@example.com', age: 41, website: '' });
    cmp.submit();
    ctrl.expectOne(`${API}/api/profile`).flush({ saved: true });
    expect(cmp.hasUnsavedChanges()).toBeFalse();
  });
});
