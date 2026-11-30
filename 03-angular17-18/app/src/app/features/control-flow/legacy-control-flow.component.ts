import { NgFor, NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { Role, Todo } from './control-flow.component';

/**
 * "BEFORE" — v16 style: structural directives imported from @angular/common,
 * @Input() decorators, trackBy function, ng-template for else.
 * The sibling MigratedControlFlowComponent was produced by running
 *   ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated
 * on an identical copy of this template.
 */
@Component({
  selector: 'app-legacy-control-flow',
  standalone: true,
  imports: [NgIf, NgFor, NgSwitch, NgSwitchCase, NgSwitchDefault],
  templateUrl: './legacy-control-flow.component.html',
})
export class LegacyControlFlowComponent {
  @Input() loggedIn = false;
  @Input() role: Role = 'viewer';
  @Input() todos: Todo[] = [];

  trackById(_index: number, todo: Todo) {
    return todo.id;
  }
}
