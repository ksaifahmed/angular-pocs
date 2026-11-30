import { Component, Input } from '@angular/core';

/**
 * Classic NgModule-declared component (standalone: false is the default in v16).
 * It cannot be imported directly - only via the module that declares it.
 */
@Component({
  selector: 'app-legacy-greeting',
  template: `
    <p class="legacy">Hello {{ name | uppercase }} from an NgModule component.</p>
    <ul>
      <li *ngFor="let f of features">{{ f }}</li>
    </ul>
  `,
})
export class LegacyGreetingComponent {
  @Input() name = 'world';
  readonly features = ['declared in LegacyGreetingModule', 'CommonModule imported by the module'];
}
