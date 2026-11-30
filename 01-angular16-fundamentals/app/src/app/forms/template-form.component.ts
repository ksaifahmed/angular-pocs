import { JsonPipe, NgIf } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ForbiddenNameDirective } from './forbidden-name.directive';

export interface ContactModel {
  name: string;
  email: string;
}

/**
 * Template-driven form: the form model is created implicitly by ngModel directives.
 * Validation is declared with attributes (required, email, minlength, custom directive).
 * Note: the form model is built asynchronously (after a microtask), which matters in tests.
 */
@Component({
  selector: 'app-template-form',
  standalone: true,
  imports: [FormsModule, NgIf, JsonPipe, ForbiddenNameDirective],
  template: `
    <form #f="ngForm" (ngSubmit)="submit(f)">
      <label>
        Name
        <input name="name" [(ngModel)]="model.name" #name="ngModel" required minlength="2" appForbiddenName="bob" />
      </label>
      <div class="error name-error" *ngIf="name.invalid && name.touched">
        <span *ngIf="name.errors?.['required']">Name is required.</span>
        <span *ngIf="name.errors?.['minlength']">At least 2 characters.</span>
        <span *ngIf="name.errors?.['forbiddenName']">"bob" is not allowed.</span>
      </div>

      <label>
        Email
        <input name="email" type="email" [(ngModel)]="model.email" #email="ngModel" required email />
      </label>
      <div class="error email-error" *ngIf="email.invalid && email.touched">Valid email required.</div>

      <button type="submit" class="submit" [disabled]="f.invalid">Send</button>
    </form>
    <p class="submitted" *ngIf="submitted">Submitted: {{ submitted | json }}</p>
  `,
})
export class TemplateFormComponent {
  model: ContactModel = { name: '', email: '' };
  submitted: ContactModel | null = null;

  submit(form: NgForm): void {
    if (form.invalid) return;
    this.submitted = { ...this.model };
    form.resetForm({ name: '', email: '' });
  }
}
