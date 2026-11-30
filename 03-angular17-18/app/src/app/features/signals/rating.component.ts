import { Component, model } from '@angular/core';

/**
 * model() (17.2, developer preview): a WRITABLE signal input that supports two-way binding.
 * Parent: <app-rating [(value)]="mySignal" />  (a WritableSignal or a plain field both work).
 * Calling value.set() inside the child propagates to the parent via the implicit `valueChange` output.
 */
@Component({
  selector: 'app-rating',
  standalone: true,
  template: `
    <span class="stars">
      @for (star of stars; track star) {
        <button class="star" [class.on]="star <= value()" (click)="value.set(star)">&#9733;</button>
      }
    </span>
    <button class="clear" (click)="value.set(0)">clear</button>
  `,
  styles: `.star.on { color: #e0a800; }`,
})
export class RatingComponent {
  readonly value = model(0);
  readonly stars = [1, 2, 3, 4, 5];
}
