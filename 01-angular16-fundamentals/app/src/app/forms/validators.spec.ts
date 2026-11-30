import { FormControl, FormGroup } from '@angular/forms';
import { fakeAsync, tick } from '@angular/core/testing';
import { Observable, throwError } from 'rxjs';
import { forbiddenNameValidator, passwordMatchValidator, usernameTakenValidator } from './validators';
import { UsernameService } from './username.service';

describe('forbiddenNameValidator (sync)', () => {
  const validator = forbiddenNameValidator(/test/i);

  it('returns an error object when the value matches', () => {
    expect(validator(new FormControl('my-TEST-user'))).toEqual({ forbiddenName: { value: 'my-TEST-user' } });
  });

  it('returns null for allowed or empty values', () => {
    expect(validator(new FormControl('alice'))).toBeNull();
    expect(validator(new FormControl(''))).toBeNull();
    expect(validator(new FormControl(null))).toBeNull();
  });
});

describe('passwordMatchValidator (cross-field, on the group)', () => {
  const group = (password: string, confirm: string) =>
    new FormGroup(
      { password: new FormControl(password), confirm: new FormControl(confirm) },
      { validators: passwordMatchValidator }
    );

  it('flags a mismatch on the group, not on the controls', () => {
    const g = group('secret1', 'secret2');
    expect(g.errors).toEqual({ passwordMismatch: true });
    expect(g.controls.confirm.errors).toBeNull();
  });

  it('is valid when both match or when one is still empty', () => {
    expect(group('secret1', 'secret1').errors).toBeNull();
    expect(group('secret1', '').errors).toBeNull();
  });

  it('re-validates when a child control changes', () => {
    const g = group('a', 'b');
    g.controls.confirm.setValue('a');
    expect(g.valid).toBeTrue();
  });
});

describe('usernameTakenValidator (async)', () => {
  let service: UsernameService;

  beforeEach(() => (service = new UsernameService()));

  it('control is PENDING, then INVALID for a taken name after debounce + latency', fakeAsync(() => {
    const control = new FormControl('admin', { asyncValidators: usernameTakenValidator(service) });
    expect(control.status).toBe('PENDING');
    tick(300); // debounce
    expect(control.status).toBe('PENDING');
    tick(UsernameService.LATENCY_MS);
    expect(control.status).toBe('INVALID');
    expect(control.errors).toEqual({ usernameTaken: true });
  }));

  it('control becomes VALID for a free name', fakeAsync(() => {
    const control = new FormControl('alice', { asyncValidators: usernameTakenValidator(service) });
    tick(300 + UsernameService.LATENCY_MS);
    expect(control.status).toBe('VALID');
  }));

  it('typing quickly cancels previous checks: only the last value hits the service', fakeAsync(() => {
    const spy = spyOn(service, 'isTaken').and.callThrough();
    const control = new FormControl('', { asyncValidators: usernameTakenValidator(service) });
    ['r', 'ro', 'roo', 'root'].forEach((v) => {
      control.setValue(v);
      tick(100); // faster than the 300ms debounce
    });
    tick(300 + UsernameService.LATENCY_MS);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('root');
    expect(control.hasError('usernameTaken')).toBeTrue();
  }));

  it('async validators do not run while sync validators fail', fakeAsync(() => {
    const spy = spyOn(service, 'isTaken').and.callThrough();
    const control = new FormControl('test-admin', {
      validators: forbiddenNameValidator(/test/),
      asyncValidators: usernameTakenValidator(service),
    });
    tick(1000);
    expect(spy).not.toHaveBeenCalled();
    expect(control.errors).toEqual({ forbiddenName: { value: 'test-admin' } });
  }));

  it('falls back to "valid" if the backend errors (never stuck in PENDING)', fakeAsync(() => {
    const failing = {
      isTaken: (): Observable<boolean> => throwError(() => new Error('boom')),
    } as unknown as UsernameService;
    const control = new FormControl('bob', { asyncValidators: usernameTakenValidator(failing) });
    tick(1000);
    expect(control.status).toBe('VALID');
  }));
});
