import { Component, inject } from '@angular/core';
import { CdStore } from './cd-store.service';
import { OnPushSourcesComponent } from './onpush-sources.component';
import { OnPushTickerComponent } from './onpush-ticker.component';
import { DefaultUserCardComponent, OnPushUserCardComponent, User } from './user-cards.component';

@Component({
  selector: 'app-change-detection-page',
  standalone: true,
  imports: [DefaultUserCardComponent, OnPushUserCardComponent, OnPushTickerComponent, OnPushSourcesComponent],
  template: `
    <h2>3. Change Detection: Default vs OnPush</h2>

    <section>
      <h3>Mutating vs replacing an &#64;Input object</h3>
      <p>Parent holds: <code class="parent-name">{{ user.name }}</code></p>
      <button type="button" class="mutate" (click)="mutateUser()">Mutate user.name</button>
      <button type="button" class="replace" (click)="replaceUser()">Replace user (new object)</button>
      <app-default-user-card [user]="user"></app-default-user-card>
      <app-onpush-user-card [user]="user"></app-onpush-user-card>
    </section>

    <section>
      <h3>Async update inside an OnPush component: markForCheck</h3>
      <app-onpush-ticker></app-onpush-ticker>
    </section>

    <section>
      <h3>OnPush + plain field vs async pipe vs signal</h3>
      <p>
        The buttons live in the (Default) parent, so the click does not mark the OnPush child dirty.
        Only the async pipe / signal do. Once the child is dirty, ALL its bindings refresh - including the stale plain field.
      </p>
      <button type="button" class="inc-plain" (click)="store.incrementPlain()">plain++</button>
      <button type="button" class="inc-obs" (click)="store.incrementObservable()">subject.next()</button>
      <button type="button" class="inc-signal" (click)="store.incrementSignal()">signal.update()</button>
      <button type="button" (click)="store.reset()">Reset</button>
      <app-onpush-sources></app-onpush-sources>
    </section>
  `,
})
export class ChangeDetectionPageComponent {
  readonly store = inject(CdStore);
  user: User = { name: 'Ada' };
  private n = 0;

  mutateUser(): void {
    // Same reference -> OnPush child does not see a "new" input.
    this.user.name = `Ada (mutated ${++this.n})`;
  }

  replaceUser(): void {
    // New reference -> OnPush child is marked dirty.
    this.user = { ...this.user, name: `Grace (replaced ${++this.n})` };
  }
}
