import { Component, computed, signal } from '@angular/core';
import { LegacyControlFlowComponent } from './legacy-control-flow.component';
import { MigratedControlFlowComponent } from './migrated/migrated-control-flow.component';

export interface Todo {
  id: number;
  title: string;
  done: boolean;
}

export type Role = 'admin' | 'editor' | 'viewer' | 'guest';

/**
 * v17 built-in control flow: @if / @else if / @else, @for (track, @empty, $index/$count/$first/$last/$even/$odd),
 * @switch / @case / @default. No CommonModule import required — the blocks are part of the template syntax.
 * (Developer preview in v17, stable in v18.)
 */
@Component({
  selector: 'app-control-flow',
  standalone: true,
  imports: [LegacyControlFlowComponent, MigratedControlFlowComponent],
  templateUrl: './control-flow.component.html',
})
export class ControlFlowComponent {
  private nextId = 4;
  readonly loggedIn = signal(false);
  readonly role = signal<Role>('viewer');
  readonly todos = signal<Todo[]>([
    { id: 1, title: 'Learn @if', done: true },
    { id: 2, title: 'Learn @for', done: false },
    { id: 3, title: 'Learn @switch', done: false },
  ]);
  readonly remaining = computed(() => this.todos().filter((t) => !t.done).length);
  readonly roles: Role[] = ['admin', 'editor', 'viewer', 'guest'];

  toggleLogin() {
    this.loggedIn.update((v) => !v);
  }

  add(title = `Task #${this.nextId}`) {
    this.todos.update((list) => [...list, { id: this.nextId++, title, done: false }]);
  }

  toggle(id: number) {
    // immutable update: new object for the changed row, same objects for the others
    this.todos.update((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  reverse() {
    this.todos.update((list) => [...list].reverse());
  }

  clear() {
    this.todos.set([]);
  }
}
