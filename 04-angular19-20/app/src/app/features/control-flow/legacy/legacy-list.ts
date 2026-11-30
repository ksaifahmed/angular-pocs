import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgFor, NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { User } from '../../../data/models';

/**
 * LEGACY: structural directives *ngIf / *ngFor / *ngSwitch are @deprecated since v20.
 * This file is intentionally kept as the "before" picture. The "after" picture
 * (../migrated/migrated-list.ts) was produced from a copy of this file by running
 *   ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated
 */
@Component({
  selector: 'app-legacy-list',
  imports: [NgIf, NgFor, NgSwitch, NgSwitchCase, NgSwitchDefault],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul *ngIf="users().length > 0; else empty">
      <li *ngFor="let u of users(); trackBy: trackById; let i = index">
        {{ i + 1 }}. {{ u.name }}
        <ng-container [ngSwitch]="u.role">
          <span *ngSwitchCase="'admin'">[admin]</span>
          <span *ngSwitchCase="'dev'">[developer]</span>
          <span *ngSwitchDefault>[other]</span>
        </ng-container>
      </li>
    </ul>
    <ng-template #empty><p>No users</p></ng-template>
  `,
})
export class LegacyList {
  readonly users = input<User[]>([]);
  trackById(_: number, u: User) {
    return u.id;
  }
}
