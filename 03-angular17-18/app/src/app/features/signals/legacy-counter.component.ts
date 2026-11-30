import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, numberAttribute } from '@angular/core';

/** "BEFORE" (v16 style) equivalent of CounterComponent - decorators + EventEmitter + ngOnChanges. */
@Component({
  selector: 'app-legacy-counter',
  standalone: true,
  template: `
    <span>{{ start }}</span> <button (click)="changed.emit(start + step)">+</button>
    <small> double = {{ double }}</small>
  `,
})
export class LegacyCounterComponent implements OnChanges {
  @Input({ required: true }) start!: number; // required inputs: v16.0
  @Input({ transform: numberAttribute }) step = 1; // input transforms: v16.1
  @Output() changed = new EventEmitter<number>();
  double = 0;

  ngOnChanges(changes: SimpleChanges) {
    // derived state needs a lifecycle hook (or a setter) in the decorator world
    if (changes['start']) this.double = this.start * 2;
  }
}
