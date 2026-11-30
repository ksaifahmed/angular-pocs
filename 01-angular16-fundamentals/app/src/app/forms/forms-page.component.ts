import { Component } from '@angular/core';
import { ReactiveFormComponent } from './reactive-form.component';
import { TemplateFormComponent } from './template-form.component';

@Component({
  selector: 'app-forms-page',
  standalone: true,
  imports: [TemplateFormComponent, ReactiveFormComponent],
  template: `
    <h2>4. Forms</h2>
    <section>
      <h3>Template-driven (ngModel)</h3>
      <app-template-form></app-template-form>
    </section>
    <section>
      <h3>Typed reactive form (sync, async and cross-field validators)</h3>
      <p>Try usernames <code>admin</code>, <code>root</code>, <code>angular</code> (taken) or anything with <code>test</code> (forbidden).</p>
      <app-reactive-form></app-reactive-form>
    </section>
  `,
})
export class FormsPageComponent {}
