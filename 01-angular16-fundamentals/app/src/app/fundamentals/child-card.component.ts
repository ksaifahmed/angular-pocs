import { Component, EventEmitter, Input, Output, booleanAttribute } from '@angular/core';

/**
 * Parent -> child via @Input, child -> parent via @Output.
 * `required: true` (new in v16) makes the compiler fail if the parent forgets `title`.
 * `transform: booleanAttribute` (v16.1) lets the parent write just `highlighted`.
 */
@Component({
  selector: 'app-child-card',
  standalone: true,
  template: `
    <div class="card" [class.highlighted]="highlighted">
      <h4 class="title">{{ title }}</h4>
      <p class="count">Count from parent: {{ count }}</p>
      <button type="button" class="inc" (click)="increment.emit(step)">+{{ step }} (emit to parent)</button>
    </div>
  `,
  styles: [`.card { border: 1px dashed #999; padding: .5rem; margin-bottom: .5rem; } .highlighted { background: #fff7d6; }`],
})
export class ChildCardComponent {
  @Input({ required: true }) title!: string;
  @Input() count = 0;
  @Input() step = 1;
  @Input({ transform: booleanAttribute }) highlighted = false;

  @Output() readonly increment = new EventEmitter<number>();
}
