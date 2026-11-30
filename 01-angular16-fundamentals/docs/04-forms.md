# 04 - Forms: Template-driven vs Reactive, Typed Forms, Validators

POC route: `/forms` - code in `app/src/app/forms/`.

## 1. Concepts

### Two approaches
| | Template-driven (`FormsModule`) | Reactive (`ReactiveFormsModule`) |
|---|---|---|
| Model lives in | the template (`ngModel` creates controls implicitly) | the class (`FormGroup`/`FormControl` built explicitly) |
| Data flow | two-way binding, **asynchronous** (controls are registered after a microtask) | synchronous, observable (`valueChanges`, `statusChanges`) |
| Validation | attributes (`required`, `minlength`, `email`) + validator **directives** | validator **functions** passed to controls |
| Testing | needs a DOM and `fakeAsync`/`tick` | can be unit-tested without the DOM |
| Best for | simple forms | complex/dynamic forms, cross-field rules, RxJS integration |

### Typed reactive forms (v14+)
`FormControl<T>`, `FormGroup<{...}>` and `FormArray<T>` are generic. `form.value` is `Partial<...>` (disabled
controls are excluded). `form.getRawValue()` is the full typed value.
- By default `new FormControl('')` is `FormControl<string | null>`, because `reset()` sets it to `null`.
- `nonNullable: true` (or `NonNullableFormBuilder` / `fb.nonNullable`) gives `FormControl<string>`, and
  `reset()` restores the **initial value**.
- `UntypedFormGroup` etc. exist for migration.

### Validators
- **Sync**: `(control: AbstractControl) => ValidationErrors | null`.
- **Async**: `(control) => Observable<ValidationErrors | null> | Promise<...>`. The control status is
  `PENDING` while running. Async validators run **only if all sync validators pass**. When the value changes,
  Angular unsubscribes from the previous validation observable, which cancels it.
- **Cross-field**: a validator attached to the **group**, which reads its children. The error lands on the
  group (`group.errors`), not on a child.
- In template-driven forms, wrap a validator in a directive that provides `NG_VALIDATORS` (or
  `NG_ASYNC_VALIDATORS`).

## 2. When / why / trade-offs
- Use reactive forms for anything non-trivial: you get explicit types, testable logic, dynamic controls and
  RxJS operators on `valueChanges`.
- Template-driven is less code for small forms, but logic leaks into templates and testing is async.
- Async validators hit the server. Add a debounce (`timer(300)` inside the validator, or `updateOn: 'blur'`),
  handle errors (return `null` or a specific error so the control doesn't stay `PENDING` forever), and disable
  submit while `form.pending`.

## 3. Pitfalls
- Using `form.value` and losing disabled controls. Use `getRawValue()` when you need everything.
- Forgetting `nonNullable` gives `string | null` everywhere, and `reset()` produces `null`.
- Cross-field validators on a child control don't re-run when the *sibling* changes. Put them on the group.
- Async validator with no debounce means one request per keystroke. If it never completes, the control stays
  `PENDING` (use `first()`/`take(1)`, or source observables that complete).
- Template-driven tests that assert immediately after `detectChanges()`: ngModel writes values
  asynchronously, so call `tick()` / `await fixture.whenStable()`.
- `Validators.min/max` apply to numbers. For `type="number"` inputs Angular's `NumberValueAccessor` already
  gives numbers (or `null`).

## 4. Interview Q&A
**Q1. Template-driven vs reactive forms: which and why?**
Reactive for complex, dynamic or heavily validated forms. The model is explicit, typed, synchronous and
testable without the DOM. Template-driven for simple forms where two-way binding is enough. They share the same
underlying `FormControl` classes.

**Q2. What does `nonNullable` change?**
The control's type excludes `null` (`FormControl<string>`), and `reset()` returns to the initial value instead
of `null`. `NonNullableFormBuilder` applies this to every control it creates.

**Q3. How do you write a cross-field validator (password confirmation)?**
Attach a `ValidatorFn` to the parent `FormGroup` via `{ validators: passwordMatchValidator }`. Inside it,
read `group.get('password')` and `group.get('confirm')` and return `{ passwordMismatch: true }` or `null`.
Show the error with `form.controls.passwords.errors?.['passwordMismatch']`.

**Q4. How do async validators behave, and how do you avoid flooding the server?**
They return an Observable or Promise. The control is `PENDING` until it emits, and they run only after sync
validators pass. Each value change unsubscribes from the previous run. Debounce with `timer(300).pipe(switchMap(...))`
inside the validator, or use `updateOn: 'blur'`. Always `catchError`.

**Q5. How do you use a custom validator in a template-driven form?**
Create a directive that implements `Validator` and is registered with
`{ provide: NG_VALIDATORS, useExisting: MyDirective, multi: true }`. It can delegate to the same `ValidatorFn`
used in reactive forms, as `ForbiddenNameDirective` does in the POC.

**Q6. `value` vs `getRawValue()`?**
`value` excludes disabled controls and is typed as `Partial`. `getRawValue()` includes everything and is fully
typed.

## 5. Code from the POC

Validators (`forms/validators.ts`):
```ts
export function forbiddenNameValidator(pattern: RegExp): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string | null;
    if (!value) return null;
    return pattern.test(value) ? { forbiddenName: { value } } : null;
  };
}

export const passwordMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirm')?.value;
  if (!password || !confirm) return null;
  return password === confirm ? null : { passwordMismatch: true };
};

export function usernameTakenValidator(service: UsernameService, debounceMs = 300): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    const value = (control.value as string | null) ?? '';
    if (!value) return of(null);
    return timer(debounceMs).pipe(
      switchMap(() => service.isTaken(value)),
      map((taken) => (taken ? { usernameTaken: true } : null)),
      catchError(() => of(null))
    );
  };
}
```
Fake service (`forms/username.service.ts`):
```ts
isTaken(username: string): Observable<boolean> {
  return of(this.taken.includes(username.trim().toLowerCase())).pipe(delay(UsernameService.LATENCY_MS));
}
```

Typed reactive form (`forms/reactive-form.component.ts`):
```ts
export interface SignupForm {
  username: FormControl<string>;
  email: FormControl<string>;
  age: FormControl<number | null>;
  passwords: FormGroup<{ password: FormControl<string>; confirm: FormControl<string> }>;
}

readonly form: FormGroup<SignupForm> = this.fb.group({   // fb = inject(NonNullableFormBuilder)
  username: this.fb.control('', {
    validators: [Validators.required, forbiddenNameValidator(/test/i)],
    asyncValidators: [usernameTakenValidator(this.usernames)],
  }),
  email: this.fb.control('', [Validators.required, Validators.email]),
  age: new FormControl<number | null>(null, Validators.min(18)),
  passwords: this.fb.group(
    {
      password: this.fb.control('', [Validators.required, Validators.minLength(6)]),
      confirm: this.fb.control('', Validators.required),
    },
    { validators: passwordMatchValidator }
  ),
});
```
```html
<span *ngIf="form.controls.username.pending">checking...</span>
<div *ngIf="form.controls.passwords.errors?.['passwordMismatch']">Passwords do not match.</div>
<button type="submit" [disabled]="form.invalid || form.pending">Sign up</button>
```

Template-driven form with a validator directive (`forms/template-form.component.ts`,
`forms/forbidden-name.directive.ts`):
```html
<input name="name" [(ngModel)]="model.name" #name="ngModel" required minlength="2" appForbiddenName="bob" />
<span *ngIf="name.errors?.['forbiddenName']">"bob" is not allowed.</span>
```
```ts
@Directive({
  selector: '[appForbiddenName]',
  standalone: true,
  providers: [{ provide: NG_VALIDATORS, useExisting: ForbiddenNameDirective, multi: true }],
})
export class ForbiddenNameDirective implements Validator {
  @Input('appForbiddenName') forbiddenName = '';
  validate(control: AbstractControl): ValidationErrors | null {
    return this.forbiddenName ? forbiddenNameValidator(new RegExp(this.forbiddenName, 'i'))(control) : null;
  }
}
```

Async validator test with `fakeAsync` (`forms/validators.spec.ts`):
```ts
const control = new FormControl('admin', { asyncValidators: usernameTakenValidator(service) });
expect(control.status).toBe('PENDING');
tick(300);                          // debounce
expect(control.status).toBe('PENDING');
tick(UsernameService.LATENCY_MS);   // fake server
expect(control.errors).toEqual({ usernameTaken: true });
```

## 6. Tests
- `forms/validators.spec.ts`: sync validator, cross-field validator on the group, async validator
  (PENDING -> INVALID/VALID, fast typing hits the service only once, skipped while sync fails, error fallback).
- `forms/forms-components.spec.ts`: typed initial value, `nonNullable` reset, DOM errors for mismatch,
  forbidden and taken, submit of the typed value, `min(18)`. Template-driven: two-way binding in both
  directions (async), required error, directive validator, submit + `resetForm`.
