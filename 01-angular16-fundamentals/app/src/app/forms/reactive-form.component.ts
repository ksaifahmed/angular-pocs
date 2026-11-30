import { JsonPipe, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UsernameService } from './username.service';
import { forbiddenNameValidator, passwordMatchValidator, usernameTakenValidator } from './validators';

/** Explicit type of the form (typed reactive forms, v14+). */
export interface SignupForm {
  username: FormControl<string>;
  email: FormControl<string>;
  age: FormControl<number | null>;
  passwords: FormGroup<{
    password: FormControl<string>;
    confirm: FormControl<string>;
  }>;
}

/** Value type produced by getRawValue() */
export type SignupValue = ReturnType<FormGroup<SignupForm>['getRawValue']>;

@Component({
  selector: 'app-reactive-form',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf, JsonPipe],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <label>Username <input class="username" formControlName="username" /></label>
      <span class="pending" *ngIf="form.controls.username.pending">checking...</span>
      <div class="error username-error" *ngIf="form.controls.username.errors as e">
        <span *ngIf="e['required']">Required.</span>
        <span *ngIf="e['forbiddenName']">No "test" usernames.</span>
        <span *ngIf="e['usernameTaken']">Username is taken.</span>
      </div>

      <label>Email <input class="email" formControlName="email" /></label>
      <label>Age <input class="age" type="number" formControlName="age" /></label>

      <fieldset formGroupName="passwords">
        <label>Password <input class="password" type="password" formControlName="password" /></label>
        <label>Confirm <input class="confirm" type="password" formControlName="confirm" /></label>
        <div class="error mismatch" *ngIf="form.controls.passwords.errors?.['passwordMismatch']">
          Passwords do not match.
        </div>
      </fieldset>

      <p>Status: <span class="status">{{ form.status }}</span></p>
      <button type="submit" class="submit" [disabled]="form.invalid || form.pending">Sign up</button>
      <button type="button" class="reset" (click)="form.reset()">Reset</button>
    </form>
    <p class="submitted" *ngIf="submitted">Submitted: {{ submitted | json }}</p>
  `,
})
export class ReactiveFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usernames = inject(UsernameService);

  /**
   * NonNullableFormBuilder: every control is FormControl<T> (not T | null) and
   * reset() returns to the initial value instead of null.
   * `age` deliberately uses `new FormControl<number | null>(null)` to show a nullable control.
   */
  readonly form: FormGroup<SignupForm> = this.fb.group({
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

  submitted: SignupValue | null = null;

  submit(): void {
    if (this.form.invalid || this.form.pending) return;
    this.submitted = this.form.getRawValue(); // fully typed: { username: string; ... }
  }
}
