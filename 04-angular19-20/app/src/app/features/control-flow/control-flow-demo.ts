import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LegacyList } from './legacy/legacy-list';
import { MigratedList } from './migrated/migrated-list';
import { USERS } from '../../data/fake-backend';
import { User } from '../../data/models';

@Component({
  selector: 'app-control-flow-demo',
  imports: [LegacyList, MigratedList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>*ngIf / *ngFor / *ngSwitch (deprecated in v20) vs built-in control flow</h2>
      <button (click)="toggle()">{{ users().length ? 'clear' : 'restore' }} users</button>
      <div class="card" data-testid="legacy">
        <h3>Legacy structural directives</h3>
        <app-legacy-list [users]="users()" />
      </div>
      <div class="card" data-testid="migrated">
        <h3>After ng generate &#64;angular/core:control-flow</h3>
        <app-migrated-list [users]="users()" />
      </div>
    </section>
  `,
})
export class ControlFlowDemo {
  readonly users = signal<User[]>(USERS);
  toggle() {
    this.users.update((u) => (u.length ? [] : USERS));
  }
}
