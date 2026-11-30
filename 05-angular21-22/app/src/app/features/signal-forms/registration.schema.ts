import {
  disabled,
  email,
  min,
  minLength,
  pattern,
  required,
  schema,
  validate,
  validateHttp,
} from '@angular/forms/signals';

export interface Registration {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  age: number;
  newsletter: boolean;
  newsletterTopic: string;
  acceptTerms: boolean;
}

export const emptyRegistration = (): Registration => ({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  age: 18,
  newsletter: false,
  newsletterTopic: '',
  acceptTerms: false,
});

/** Debounce (ms) applied to the async username check. */
export const USERNAME_CHECK_DEBOUNCE = 300;

/**
 * The schema is a plain, non-reactive function that registers reactive rules on paths.
 * It is reusable: `form(model, registrationSchema)`.
 */
export const registrationSchema = schema<Registration>((p) => {
  // --- sync, built-in validators
  required(p.username, { message: 'Username is required' });
  minLength(p.username, 3, { message: 'At least 3 characters' });
  pattern(p.username, /^[a-z0-9_]+$/i, { message: 'Letters, digits and _ only' });

  required(p.email, { message: 'Email is required' });
  email(p.email, { message: 'Not a valid email' });

  required(p.password, { message: 'Password is required' });
  minLength(p.password, 8, { message: 'At least 8 characters' });

  min(p.age, 18, { message: 'You must be 18 or older' });

  // `required` treats `false` as empty, so it works for "must tick" checkboxes.
  required(p.acceptTerms, { message: 'You must accept the terms' });

  // --- conditional logic with the v22 `{ when }` config
  disabled(p.newsletterTopic, { when: ({ valueOf }) => !valueOf(p.newsletter) });
  required(p.newsletterTopic, {
    message: 'Pick a topic',
    when: ({ valueOf }) => valueOf(p.newsletter),
  });

  // --- cross-field validation: read a sibling with valueOf()
  validate(p.confirmPassword, ({ value, valueOf }) =>
    value() !== valueOf(p.password) ? { kind: 'passwordMismatch', message: 'Passwords do not match' } : null,
  );

  // --- async validation backed by httpResource. Only runs when sync validators pass.
  validateHttp<string, { available: boolean }>(p.username, {
    request: ({ value }) => `/api/username-available?u=${encodeURIComponent(value())}`,
    debounce: USERNAME_CHECK_DEBOUNCE,
    onSuccess: (res) => (res.available ? null : { kind: 'usernameTaken', message: 'Username is taken' }),
    onError: () => ({ kind: 'usernameCheckFailed', message: 'Could not check username' }),
  });
});
