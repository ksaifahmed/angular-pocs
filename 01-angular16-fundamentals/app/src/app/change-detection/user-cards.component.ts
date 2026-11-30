import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export interface User {
  name: string;
}

/** Default strategy: re-checked on every change detection run. */
@Component({
  selector: 'app-default-user-card',
  standalone: true,
  template: `<p>Default card: <strong class="name">{{ user.name }}</strong></p>`,
})
export class DefaultUserCardComponent {
  @Input({ required: true }) user!: User;
}

/**
 * OnPush: re-checked only when
 *  1) an @Input reference changes (Object.is comparison),
 *  2) an event handler in this component (or a child) fires,
 *  3) the async pipe / a signal read in the template marks it dirty,
 *  4) markForCheck() / detectChanges() is called manually.
 */
@Component({
  selector: 'app-onpush-user-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>OnPush card: <strong class="name">{{ user.name }}</strong></p>`,
})
export class OnPushUserCardComponent {
  @Input({ required: true }) user!: User;
}
