# 02: Signal Forms (`@angular/forms/signals`): experimental in v21, stable in v22

## What it is
A third forms API, after template-driven and reactive forms, built on signals:

- **The model is a `WritableSignal<T>` that you own.** `form(model, schema?, options?)` wraps it in a
  **`FieldTree<T>`**, a proxy that mirrors the model's shape (`f.email`, `f.address.city`, `f.items[0]`).
- Calling a field gives you its **`FieldState`**, which is all signals: `value`, `valid`, `invalid`, `pending`, `errors`,
  `errorSummary`, `touched`, `dirty`, `disabled`, `hidden`, `readonly`, `required`, `submitting`, `min/max/minLength…`.
  It also has the methods `markAsTouched()`, `markAsDirty()`, `reset(value?)`, `getError(kind)` (v22) and
  `reloadValidation()` (v22).
- **Validation is declared in a schema function** (`schema<T>(p => { … })` or an inline lambda). Inside it you
  attach rules to *paths*: `required`, `email`, `min`, `max`, `minLength`, `maxLength`, `pattern`, `minDate`, `maxDate`,
  `validate` (custom), `validateTree`, `validateAsync` (resource-based), `validateHttp` (httpResource-based),
  `validateStandardSchema` (Zod/Valibot…), plus `disabled`, `hidden`, `readonly`, `debounce`, `apply`, `applyWhen`,
  `applyEach`, and `metadata`.
- **Binding** goes through the `FormField` directive: `<input [formField]="f.email">`. The selector is
  `[formField]` and the input alias is `formField`.
- **Submitting** uses `submit(form, action)` or `submit(form, {action, onInvalid, ignoreValidators})`, or the
  `form(…, { submission: {...} })` option. `submit` marks every field touched, runs the action only when the form is
  valid, and maps any errors returned by the action onto fields.

Verified exports in 22.3 (`forms/types/signals.d.ts`): `form, schema, submit, FormField, required, email, min, max,
minLength, maxLength, pattern, minDate, maxDate, validate, validateTree, validateAsync, validateHttp,
validateStandardSchema, disabled, hidden, readonly, debounce, apply, applyEach, applyWhen, applyWhenValue, metadata,
transformedValue, provideSignalFormsConfig, provideExperimentalWebMcpForms (@experimental)`.

## What it replaces
`FormGroup`/`FormControl` trees (reactive forms) and `ngModel` (template-driven). With those, the form owns the
state, values are `Observable`s with `valueChanges`, validators are functions attached to controls, and cross-field
validation lives on the group. Signal Forms flip this around: **your signal is the source of truth**, the form is a
derived view of it, and validation rules are declarative and reactive. Rules are re-evaluated when the signals they
read change.

## When and why
- New forms in signal-based (zoneless/OnPush) apps. Everything is a signal, so templates update without
  `markForCheck`.
- Complex conditional logic (`disabled`/`required` `{ when }`), cross-field rules (`valueOf(otherPath)`), async
  validation with debounce and cancellation (via resources), and server error mapping.
- Strong typing comes from the model type, so there is no `FormGroup<{…}>` boilerplate.
- Keep reactive forms when they are already in use. There is interop: legacy `ControlValueAccessor` components work
  with `[formField]`, and `@angular/forms/signals/compat` is available.

## Migration notes (v21 to v22 changes, per the v22 articles and confirmed in the typings)
- The `{ when }` config is the new spelling: `disabled(p.x, { when: ({valueOf}) => … })`. The positional
  `disabled(p.x, logicFn)` overload still exists in the d.ts but is described as the old form.
- `required(p, { message, when })`. `required` treats `false` as empty, so it works for "must accept" checkboxes.
- New in v22: `minDate`/`maxDate`, `debounce(path, ms | 'blur')`, the `debounce` option on `validateAsync`/`validateHttp`,
  `getError(kind)` (typed for built-in kinds), `reloadValidation()`, and `FormValueControl.reset`.
- `touched` on custom controls became an input plus a `touch` output. I did not exercise this in the POC.

## Pitfalls
- `valid()` is **not** `!invalid()`. While an async validator is pending, `valid() === false` and `invalid() === false`.
  Disable submit buttons using `invalid() || pending()`, or just call `submit()`.
- Async validators only run **after all sync validators on that field pass**. The POC asserts that no request is sent
  for a too-short username.
- The schema function is **not reactive**. It runs once to register rules. Read values inside rule callbacks
  (`({value, valueOf}) => …`), never at the top level of the schema.
- `form()` needs an injection context. Outside a component (for example in tests), pass `{ injector }`.
- Show errors only after `touched()`, otherwise users see them on first render. `submit()` marks every field touched.
- `<input type="number">` writes a `number` into the model (verified: `submitted().age === 36`).

## Interview Q&A
**Q1. Where does form state live in Signal Forms, compared with reactive forms?**
A. In your own `WritableSignal` model. `form()` only derives a `FieldTree` around it. In reactive forms the
`FormGroup` owns the value.

**Q2. How do you write a cross-field validator?**
A. Use `validate(p.confirm, ({value, valueOf}) => value() !== valueOf(p.password) ? {kind:'mismatch'} : null)`.
Reading `valueOf(p.password)` makes the rule depend on the password, so it re-runs when the password changes.

**Q3. How does async validation work?**
A. `validateAsync` takes `{params, factory, onSuccess, onError, debounce?}` and builds on `resource`.
`validateHttp` takes `{request, onSuccess, onError, debounce?, options?}` and builds on `httpResource`. A new value
cancels the previous request, and the field shows `pending()` until the result arrives.

**Q4. How do server-side errors get back onto fields?**
A. The `submit` action returns a `TreeValidationResult`, for example `{kind:'server', message, fieldTree: f.email}`.
That error appears in `f.email().errors()`.

**Q5. What is the difference between `errors()` and `errorSummary()`?**
A. `errors()` holds the field's own errors. `errorSummary()` also includes all descendants' errors.

**Q6. How do you make a field conditionally required or disabled?**
A. `required(p.topic, { when: ({valueOf}) => valueOf(p.newsletter) })` and
`disabled(p.topic, { when: ({valueOf}) => !valueOf(p.newsletter) })`.

## POC code (`app/src/app/features/signal-forms/`)

```ts
// registration.schema.ts
export const registrationSchema = schema<Registration>((p) => {
  required(p.username, { message: 'Username is required' });
  minLength(p.username, 3, { message: 'At least 3 characters' });
  pattern(p.username, /^[a-z0-9_]+$/i, { message: 'Letters, digits and _ only' });
  required(p.email, { message: 'Email is required' });
  email(p.email, { message: 'Not a valid email' });
  required(p.password, { message: 'Password is required' });
  minLength(p.password, 8, { message: 'At least 8 characters' });
  min(p.age, 18, { message: 'You must be 18 or older' });
  required(p.acceptTerms, { message: 'You must accept the terms' });

  disabled(p.newsletterTopic, { when: ({ valueOf }) => !valueOf(p.newsletter) });
  required(p.newsletterTopic, { message: 'Pick a topic', when: ({ valueOf }) => valueOf(p.newsletter) });

  validate(p.confirmPassword, ({ value, valueOf }) =>
    value() !== valueOf(p.password) ? { kind: 'passwordMismatch', message: 'Passwords do not match' } : null);

  validateHttp<string, { available: boolean }>(p.username, {
    request: ({ value }) => `/api/username-available?u=${encodeURIComponent(value())}`,
    debounce: USERNAME_CHECK_DEBOUNCE,
    onSuccess: (res) => (res.available ? null : { kind: 'usernameTaken', message: 'Username is taken' }),
    onError: () => ({ kind: 'usernameCheckFailed', message: 'Could not check username' }),
  });
});
```

```ts
// registration-form.ts
export class RegistrationForm {
  readonly model = signal<Registration>(emptyRegistration());
  readonly regForm = form(this.model, registrationSchema);
  readonly submitted = signal<Registration | null>(null);

  async onSubmit(event: Event) {
    event.preventDefault();
    await submit(this.regForm, async (f) => {
      const value = f().value();
      if (SERVER_REJECTED_EMAILS.includes(value.email)) {
        return { kind: 'server', message: 'Email already registered', fieldTree: f.email };
      }
      this.submitted.set(value);
      return null;
    });
  }
}
```

```html
<input id="username" [formField]="regForm.username" />
@if (regForm.username().pending()) { <span>checking availability…</span> }
@if (regForm.username().touched()) {
  @for (e of regForm.username().errors(); track e.kind) { <p class="error">{{ e.message }}</p> }
}
```

Tests (`registration-form.spec.ts`, 10 tests) cover: built-in errors and messages, typed `getError('minLength')`,
cross-field reactivity, `{when}` disable/require, async `pending` → `usernameTaken` via HttpTestingController, no
async call while sync validation fails, error display after touch, invalid submit (touches everything, no action),
valid submit, and server-error mapping.
