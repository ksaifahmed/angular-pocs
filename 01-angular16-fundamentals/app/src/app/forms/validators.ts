import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Observable, map, of, timer, switchMap, catchError } from 'rxjs';
import { UsernameService } from './username.service';

/** Sync validator factory: fails when the value matches `pattern`. */
export function forbiddenNameValidator(pattern: RegExp): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string | null;
    if (!value) return null; // leave "empty" to Validators.required
    return pattern.test(value) ? { forbiddenName: { value } } : null;
  };
}

/**
 * Cross-field validator: attached to the GROUP, so it can read sibling controls.
 * Error is reported on the group (`group.errors.passwordMismatch`).
 */
export const passwordMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirm')?.value;
  if (!password || !confirm) return null;
  return password === confirm ? null : { passwordMismatch: true };
};

/**
 * Async validator factory. Angular cancels the previous pending validation when the
 * value changes (it unsubscribes), and the small timer() acts as a debounce so we
 * don't hit the "server" on every keystroke.
 */
export function usernameTakenValidator(service: UsernameService, debounceMs = 300): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    const value = (control.value as string | null) ?? '';
    if (!value) return of(null);
    return timer(debounceMs).pipe(
      switchMap(() => service.isTaken(value)),
      map((taken) => (taken ? { usernameTaken: true } : null)),
      catchError(() => of(null)) // never leave the control stuck in PENDING
    );
  };
}
