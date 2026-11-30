import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { q, sleep, text, typeInto } from '../../../testing/dom';
import { RegistrationForm } from './registration-form';
import { emptyRegistration, Registration, registrationSchema, USERNAME_CHECK_DEBOUNCE } from './registration.schema';

const kinds = (errors: { kind: string }[]) => errors.map((e) => e.kind);

describe('Signal Forms — registration (@angular/forms/signals)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Builds the form outside a component — schemas are plain functions, easy to unit test. */
  function makeForm(initial: Partial<Registration> = {}) {
    const model = signal<Registration>({ ...emptyRegistration(), ...initial });
    const f = form(model, registrationSchema, { injector: TestBed.inject(Injector) });
    return { model, f };
  }

  /** Flush the debounced username availability check. */
  async function answerUsernameCheck(available: boolean, username: string) {
    await sleep(USERNAME_CHECK_DEBOUNCE + 50);
    TestBed.tick();
    const req = http.expectOne(`/api/username-available?u=${username}`);
    req.flush({ available });
    await sleep(0);
    TestBed.tick();
  }

  it('is invalid when empty and reports built-in validator errors with custom messages', () => {
    const { f } = makeForm();
    expect(f().valid()).toBe(false);
    expect(f().invalid()).toBe(true);
    expect(kinds(f.username().errors())).toEqual(['required']);
    expect(f.username().errors()[0].message).toBe('Username is required');
    expect(kinds(f.email().errors())).toEqual(['required']);
    expect(kinds(f.acceptTerms().errors())).toEqual(['required']); // `false` counts as empty
  });

  it('applies minLength / pattern / email / min validators', () => {
    const { f } = makeForm({ username: 'a!', email: 'nope', password: 'short', age: 16 });
    expect(kinds(f.username().errors())).toEqual(['minLength', 'pattern']);
    expect(kinds(f.email().errors())).toEqual(['email']);
    expect(kinds(f.password().errors())).toEqual(['minLength']);
    expect(kinds(f.age().errors())).toEqual(['min']);
    // v22: typed getError()
    expect(f.password().getError('minLength')?.minLength).toBe(8);
  });

  it('cross-field: confirmPassword must equal password (reactive to both fields)', () => {
    const { f, model } = makeForm({ password: 'supersecret', confirmPassword: 'different' });
    expect(kinds(f.confirmPassword().errors())).toEqual(['passwordMismatch']);
    model.update((m) => ({ ...m, confirmPassword: 'supersecret' }));
    expect(f.confirmPassword().errors()).toEqual([]);
    f.password().value.set('changed-it!');
    expect(kinds(f.confirmPassword().errors())).toEqual(['passwordMismatch']);
  });

  it('conditional rules with { when }: topic is disabled unless newsletter, then required', () => {
    const { f } = makeForm();
    expect(f.newsletterTopic().disabled()).toBe(true);
    expect(f.newsletterTopic().errors()).toEqual([]);
    f.newsletter().value.set(true);
    expect(f.newsletterTopic().disabled()).toBe(false);
    expect(kinds(f.newsletterTopic().errors())).toEqual(['required']);
  });

  it('async validateHttp: pending while the request is in flight, then usernameTaken', async () => {
    const { f } = makeForm({ username: 'admin' });
    TestBed.tick();
    expect(f.username().pending()).toBe(true);
    expect(f.username().valid()).toBe(false); // pending => not valid…
    expect(f.username().invalid()).toBe(false); // …but not invalid either
    await answerUsernameCheck(false, 'admin');
    expect(f.username().pending()).toBe(false);
    expect(kinds(f.username().errors())).toEqual(['usernameTaken']);
  });

  it('async validation does not run while sync validators fail', async () => {
    makeForm({ username: 'ab' }); // minLength fails
    await sleep(USERNAME_CHECK_DEBOUNCE + 50);
    TestBed.tick();
    http.expectNone((r) => r.url.startsWith('/api/username-available'));
  });

  describe('component', () => {
    async function fillValid(fixture: ReturnType<typeof TestBed.createComponent<RegistrationForm>>, email = 'ada@example.com') {
      typeInto(fixture, '#username', 'ada_l');
      typeInto(fixture, '#email', email);
      typeInto(fixture, '#password', 'correct-horse');
      typeInto(fixture, '#confirmPassword', 'correct-horse');
      typeInto(fixture, '#age', '36');
      (q(fixture, '#terms') as HTMLInputElement).click();
      await fixture.whenStable();
      await answerUsernameCheck(true, 'ada_l');
      await fixture.whenStable();
    }

    it('binds inputs with [formField] and shows errors only once touched', async () => {
      const fixture = TestBed.createComponent(RegistrationForm);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('[data-error="required"]')).toBeNull();
      typeInto(fixture, '#username', '');
      await fixture.whenStable();
      expect(text(fixture, '[data-error="required"]')).toBe('Username is required');
      typeInto(fixture, '#username', 'xy');
      await fixture.whenStable();
      expect(fixture.componentInstance.model().username).toBe('xy'); // model updated by the view
      expect(text(fixture, '[data-error="minLength"]')).toBe('At least 3 characters');
    });

    it('submit() on an invalid form marks everything touched and does not run the action', async () => {
      const fixture = TestBed.createComponent(RegistrationForm);
      await fixture.whenStable();
      q(fixture, '#submit').click();
      await sleep(0);
      await fixture.whenStable();
      expect(fixture.componentInstance.regForm.email().touched()).toBe(true);
      expect(fixture.nativeElement.querySelectorAll('.error').length).toBeGreaterThan(3);
      expect(fixture.componentInstance.submitted()).toBeNull();
    });

    it('submits a valid form', async () => {
      const fixture = TestBed.createComponent(RegistrationForm);
      await fixture.whenStable();
      await fillValid(fixture);
      expect(text(fixture, '#valid')).toBe('true');
      q(fixture, '#submit').click();
      await sleep(0);
      await fixture.whenStable();
      expect(text(fixture, '#success')).toBe('Registered ada_l (ada@example.com)');
      expect(fixture.componentInstance.submitted()?.age).toBe(36); // number input => number model
    });

    it('maps server-side errors returned from the submit action onto the targeted field', async () => {
      const fixture = TestBed.createComponent(RegistrationForm);
      await fixture.whenStable();
      await fillValid(fixture, 'taken@example.com');
      q(fixture, '#submit').click();
      await sleep(0);
      await fixture.whenStable();
      const f = fixture.componentInstance.regForm;
      expect(kinds(f.email().errors())).toContain('server');
      expect(text(fixture, '[data-error="server"]')).toBe('Email already registered');
      expect(fixture.componentInstance.submitted()).toBeNull();
    });
  });
});
