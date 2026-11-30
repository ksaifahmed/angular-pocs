import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { applyServerErrors, findControl, isValidationProblem, ValidationProblemDetails } from './server-validation';

describe('server validation mapping', () => {
  function buildForm() {
    return new FormGroup({
      displayName: new FormControl('x', Validators.required),
      email: new FormControl('taken@example.com'),
      address: new FormGroup({ street: new FormControl('') }),
      items: new FormArray([new FormGroup({ name: new FormControl('') })]),
    });
  }

  const problem = (errors: Record<string, string[]>): ValidationProblemDetails => ({
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
    title: 'One or more validation errors occurred.',
    status: 400,
    errors,
  });

  it('recognises a 400 ValidationProblemDetails response', () => {
    expect(isValidationProblem(new HttpErrorResponse({ status: 400, error: problem({ email: ['bad'] }) }))).toBeTrue();
    expect(isValidationProblem(new HttpErrorResponse({ status: 400, error: { title: 'no errors map' } }))).toBeFalse();
    expect(isValidationProblem(new HttpErrorResponse({ status: 500, error: problem({}) }))).toBeFalse();
    expect(isValidationProblem(new Error('x'))).toBeFalse();
  });

  it('maps errors onto matching controls (case-insensitive) as { server } and marks them touched', () => {
    const form = buildForm();
    const leftovers = applyServerErrors(form, problem({ Email: ['This email is already registered.'], displayName: ['A', 'B'] }));

    expect(leftovers).toEqual([]);
    expect(form.controls.email.errors).toEqual({ server: 'This email is already registered.' });
    expect(form.controls.email.touched).toBeTrue();
    expect(form.controls.displayName.errors?.['server']).toBe('A B');
  });

  it('resolves nested and indexed keys (Address.Street, Items[0].Name, $.email)', () => {
    const form = buildForm();
    expect(findControl(form, 'Address.Street')).toBe(form.get('address.street'));
    expect(findControl(form, 'Items[0].Name')).toBe(form.get('items.0.name'));
    expect(findControl(form, '$.email')).toBe(form.get('email'));
    expect(findControl(form, 'nope')).toBeNull();
  });

  it('returns unknown keys and the model-level "" key as form-level errors', () => {
    const form = buildForm();
    const leftovers = applyServerErrors(form, problem({ '': ['Display name and email local part must differ.'], ghost: ['?'] }));
    expect(leftovers).toEqual(['Display name and email local part must differ.', '?']);
    expect(form.errors).toEqual({ server: leftovers });
  });

  it('keeps existing client errors and the server error disappears after the user edits the control', () => {
    const form = buildForm();
    form.controls.displayName.setValue('');
    applyServerErrors(form, problem({ displayName: ['Display name is required.'] }));
    expect(form.controls.displayName.errors).toEqual({ required: true, server: 'Display name is required.' });

    form.controls.displayName.setValue('Bobby');
    expect(form.controls.displayName.errors).toBeNull();
  });
});
