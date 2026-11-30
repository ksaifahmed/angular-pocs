import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LegacyBadgeModule } from './legacy-badge.module';
import { Highlight } from './highlight';

/**
 * No `standalone: true` anywhere in this app - it is the default since v19.
 * Standalone components can still import NgModules (interop works both ways).
 */
@Component({
  selector: 'app-standalone-demo',
  imports: [LegacyBadgeModule, Highlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>Standalone by default (v19) and typed host bindings (v20)</h2>
      <div class="card">
        NgModule-declared component used from a standalone component:
        <app-legacy-badge text="declared in LegacyBadgeModule" />
      </div>
      <div class="card">
        <button [appHighlight]="on()" (click)="on.set(!on())" data-testid="hl">
          host bindings: {{ on() ? 'highlighted' : 'normal' }}
        </button>
      </div>
    </section>
  `,
  styles: `.highlighted { outline: 3px solid #7a5cff; }`,
})
export class StandaloneDemo {
  readonly on = signal(false);
}
