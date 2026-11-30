import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { API_BASE_URL } from '../../core/config';
import { HasUnsavedChanges } from '../../core/auth/auth.guards';
import { applyServerErrors, isValidationProblem } from '../../core/forms/server-validation';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf, NgFor],
  template: `
    <h2>Profile (server-side validation)</h2>
    <p class="hint">
      Try <code>taken&#64;example.com</code>, age 12, website <code>ftp://x</code>, or display name equal to the email
      local part. Tick "bypass client validation" to send invalid data and see the API's ValidationProblemDetails mapped onto the controls.
      Leaving with unsaved changes triggers the CanDeactivate guard.
    </p>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <label>Display name <input formControlName="displayName" name="displayName" /></label>
      <small class="error field-error" data-field="displayName" *ngIf="errorText('displayName') as e">{{ e }}</small>

      <label>Email <input formControlName="email" name="email" /></label>
      <small class="error field-error" data-field="email" *ngIf="errorText('email') as e">{{ e }}</small>

      <label>Age <input type="number" formControlName="age" name="age" /></label>
      <small class="error field-error" data-field="age" *ngIf="errorText('age') as e">{{ e }}</small>

      <label>Website <input formControlName="website" name="website" /></label>
      <small class="error field-error" data-field="website" *ngIf="errorText('website') as e">{{ e }}</small>

      <ul class="error form-errors" *ngIf="formErrors.length">
        <li *ngFor="let e of formErrors">{{ e }}</li>
      </ul>

      <label class="inline"><input type="checkbox" [checked]="bypassClient" (change)="bypassClient = !bypassClient" /> bypass client validation</label>
      <button type="submit" [disabled]="saving">Save</button>
      <span *ngIf="saved" class="ok">Saved.</span>
    </form>
  `,
})
export class ProfileComponent implements HasUnsavedChanges {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);

  readonly form = inject(FormBuilder).nonNullable.group({
    // Client-side validators = fast feedback/UX. The server re-validates everything (and knows things we don't,
    // e.g. "email already registered").
    displayName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    age: [null as number | null, [Validators.required]],
    website: [''],
  });

  bypassClient = false;
  saving = false;
  saved = false;
  formErrors: string[] = [];

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  errorText(name: 'displayName' | 'email' | 'age' | 'website'): string | null {
    const c = this.form.controls[name];
    if (!c.errors || !(c.touched || c.dirty)) return null;
    if (c.errors['server']) return c.errors['server'] as string;
    if (c.errors['required']) return 'Required (client-side).';
    if (c.errors['email']) return 'Invalid email (client-side).';
    if (c.errors['maxlength']) return 'Too long (client-side).';
    return 'Invalid.';
  }

  submit(): void {
    this.formErrors = [];
    this.saved = false;
    if (this.form.invalid && !this.bypassClient) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.http.post(`${this.api}/api/profile`, this.form.getRawValue()).subscribe({
      next: () => {
        this.saving = false;
        this.saved = true;
        this.form.markAsPristine();
      },
      error: (err: unknown) => {
        this.saving = false;
        if (isValidationProblem(err)) {
          this.formErrors = applyServerErrors(this.form, err.error);
        } else if (err instanceof HttpErrorResponse) {
          this.formErrors = [`Request failed (${err.status}).`];
        }
      },
    });
  }
}
