import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { User } from '../../../data/models';

/**
 * AFTER: this file started as a copy of ../legacy/legacy-list.ts and was migrated by the schematic.
 * Command used (run inside the container):
 *   ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated
 */
@Component({
  selector: 'app-migrated-list',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (users().length > 0) {
      <ul>
        @for (u of users(); track trackById(i, u); let i = $index) {
          <li>
            {{ i + 1 }}. {{ u.name }}
            @switch (u.role) {
              @case ('admin') {
                <span>[admin]</span>
              }
              @case ('dev') {
                <span>[developer]</span>
              }
              @default {
                <span>[other]</span>
              }
            }
          </li>
        }
      </ul>
    } @else {
      <p>No users</p>
    }
    `,
})
export class MigratedList {
  readonly users = input<User[]>([]);
  trackById(_: number, u: User) {
    return u.id;
  }
}
