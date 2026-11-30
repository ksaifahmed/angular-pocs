import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';

/**
 * OnPush component whose state changes asynchronously (setTimeout).
 * Zone.js still triggers an app-wide tick, but this view is not dirty, so it
 * is skipped unless we call markForCheck().
 */
@Component({
  selector: 'app-onpush-ticker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>OnPush ticker value: <strong class="ticker-value">{{ value }}</strong></p>
    <button type="button" class="silent" (click)="updateLater(false)">Update in 500ms (no markForCheck)</button>
    <button type="button" class="marked" (click)="updateLater(true)">Update in 500ms + markForCheck</button>
  `,
})
export class OnPushTickerComponent {
  value = 0;
  private readonly cdr = inject(ChangeDetectorRef);

  updateLater(markForCheck: boolean): void {
    setTimeout(() => {
      this.value++;
      if (markForCheck) {
        this.cdr.markForCheck(); // mark this view + ancestors dirty for the next tick
      }
    }, 500);
  }
}
