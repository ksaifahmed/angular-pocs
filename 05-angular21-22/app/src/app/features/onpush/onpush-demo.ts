import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

export interface Config {
  label: string;
}

/** No `changeDetection` => OnPush in v22 (was Default/"Eager" up to v21). */
@Component({
  selector: 'app-default-child',
  template: `<p class="default-child">implicit (OnPush): <b>{{ config().label }}</b></p>`,
})
export class DefaultChild {
  readonly config = input.required<Config>();
}

/** Opt back into the pre-v22 behaviour explicitly. `Default` still exists but is deprecated. */
@Component({
  selector: 'app-eager-child',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<p class="eager-child">Eager: <b>{{ config().label }}</b></p>`,
})
export class EagerChild {
  readonly config = input.required<Config>();
}

/** A child relying on a plain (non-signal) field changed outside a template event. */
@Component({
  selector: 'app-plain-field',
  template: `
    <p class="plain-field">plain field: <b>{{ count }}</b> · signal: <b class="signal-field">{{ countSig() }}</b></p>
    <button type="button" class="later" (click)="incrementLater()">increment both after 100ms (setTimeout)</button>
    <button type="button" class="now" (click)="count = count + 1">increment plain field via (click)</button>
  `,
})
export class PlainFieldChild {
  count = 0;
  readonly countSig = signal(0);

  incrementLater() {
    setTimeout(() => {
      this.count++; // not tracked: nothing schedules CD for an OnPush component
      this.countSig.update((c) => c + 1); // signal read in template => marks view dirty + schedules CD
    }, 100);
  }
}

@Component({
  selector: 'app-onpush-demo',
  imports: [DefaultChild, EagerChild, PlainFieldChild],
  // Parent is explicitly Eager so it is always re-checked when CD runs.
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './onpush-demo.html',
})
export class OnPushDemo {
  /** Same object reference is passed to both children and mutated in place. */
  readonly config: Config = { label: 'v1' };
  readonly renders = signal(0);
  private version = 1;

  mutateInPlace() {
    this.config.label = `v${++this.version}`;
    this.renders.update((r) => r + 1); // forces the parent (and so CD traversal) to run
  }
}
