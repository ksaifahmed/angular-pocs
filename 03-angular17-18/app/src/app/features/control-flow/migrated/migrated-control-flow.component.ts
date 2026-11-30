
import { Component, Input } from '@angular/core';
import type { Role, Todo } from '../control-flow.component';

/**
 * "AFTER" — an identical copy of LegacyControlFlowComponent on which we ran (inside the container):
 *   npx ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated --format
 * The schematic rewrote the template to @if/@for/@switch and removed the now-unused NgIf/NgFor/NgSwitch imports.
 */
@Component({
  selector: 'app-migrated-control-flow',
  standalone: true,
  imports: [],
  templateUrl: './migrated-control-flow.component.html',
})
export class MigratedControlFlowComponent {
  @Input() loggedIn = false;
  @Input() role: Role = 'viewer';
  @Input() todos: Todo[] = [];

  trackById(_index: number, todo: Todo) {
    return todo.id;
  }
}
