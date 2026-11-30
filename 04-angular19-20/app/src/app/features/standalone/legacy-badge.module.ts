import { Component, Input, NgModule } from '@angular/core';

/**
 * Since v19 every component/directive/pipe is standalone by default.
 * A class that is *declared* in an NgModule must now opt out explicitly with `standalone: false`
 * (ng update adds it automatically). Without it the build fails with
 * "Component is standalone, and cannot be declared in an NgModule".
 */
@Component({
  selector: 'app-legacy-badge',
  standalone: false,
  template: `<span class="status" data-testid="legacy-badge">{{ text }}</span>`,
})
export class LegacyBadge {
  @Input() text = '';
}

@NgModule({
  declarations: [LegacyBadge],
  exports: [LegacyBadge],
})
export class LegacyBadgeModule {}
