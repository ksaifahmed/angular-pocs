import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/** Stand-in for an expensive component whose JS we only want to download/hydrate on demand. */
@Component({
  selector: 'app-heavy-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <strong>{{ title() }}</strong>
      <button (click)="clicks.set(clicks() + 1)">clicked {{ clicks() }} times</button>
    </div>
  `,
})
export class HeavyWidget {
  readonly title = input('Heavy widget');
  readonly clicks = signal(0);
}
