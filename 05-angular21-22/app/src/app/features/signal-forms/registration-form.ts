import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { emptyRegistration, Registration, registrationSchema } from './registration.schema';

/** Emails the "server" rejects on submit — demonstrates server errors mapped onto a field. */
export const SERVER_REJECTED_EMAILS = ['taken@example.com'];

@Component({
  selector: 'app-registration-form',
  imports: [FormField, JsonPipe],
  templateUrl: './registration-form.html',
})
export class RegistrationForm {
  /** The model is the single source of truth: a plain WritableSignal. */
  readonly model = signal<Registration>(emptyRegistration());
  /** `form()` wraps the model in a FieldTree; validation is declared by the schema. */
  readonly regForm = form(this.model, registrationSchema);

  readonly submitted = signal<Registration | null>(null);

  async onSubmit(event: Event) {
    event.preventDefault();
    // submit(): marks all fields touched, runs `action` only when valid,
    // and maps returned errors back onto fields (here: a server-side email error).
    await submit(this.regForm, async (f) => {
      await Promise.resolve(); // pretend network call
      const value = f().value();
      if (SERVER_REJECTED_EMAILS.includes(value.email)) {
        return { kind: 'server', message: 'Email already registered', fieldTree: f.email };
      }
      this.submitted.set(value);
      return null;
    });
  }

  reset() {
    this.regForm().reset(emptyRegistration());
    this.submitted.set(null);
  }
}
