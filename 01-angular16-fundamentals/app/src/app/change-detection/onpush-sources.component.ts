import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CdStore } from './cd-store.service';

/** OnPush component that reads the same counter three different ways. */
@Component({
  selector: 'app-onpush-sources',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe],
  template: `
    <ul>
      <li>plain field: <span class="plain">{{ store.plainCount }}</span></li>
      <li>async pipe: <span class="async">{{ store.count$ | async }}</span></li>
      <li>signal: <span class="signal">{{ store.countSignal() }}</span></li>
    </ul>
  `,
})
export class OnPushSourcesComponent {
  readonly store = inject(CdStore);
}
