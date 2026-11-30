# 03 - Change Detection: Default vs OnPush

POC route: `/change-detection` - code in `app/src/app/change-detection/`.

## 1. Concepts
**Change detection (CD)** is how Angular syncs component state to the DOM. In a zone.js app (all v16 apps),
zone.js patches async APIs (events, `setTimeout`, XHR, Promises). When one of them finishes, Angular calls
`ApplicationRef.tick()`, which walks the component tree **top-down** and re-evaluates template bindings.

- **Default** (`ChangeDetectionStrategy.Default`): the component is checked on **every** tick.
- **OnPush**: the component (and its subtree) is checked only when its view is **dirty**. A view becomes
  dirty when:
  1. an `@Input` gets a **new reference** (compared with `Object.is`);
  2. a DOM event bound in **this component's template (or a child's)** fires;
  3. the `async` pipe receives a value (it calls `markForCheck()`);
  4. a **signal read in its template** changes (v16);
  5. you call `ChangeDetectorRef.markForCheck()` (marks it and its ancestors dirty for the next tick).
     `detectChanges()` checks it synchronously right away.

Once an OnPush view is dirty and gets checked, **all** of its bindings are re-evaluated, including plain fields
that changed earlier "silently".

## 2. When / why / trade-offs
- **Why OnPush**: performance (whole subtrees are skipped) and predictability. It pushes you towards
  immutable data, `async` pipe and signals. Good default for presentational components and large lists.
- **Costs**: mutating objects and arrays no longer shows up. Code that updates fields from callbacks
  (`setTimeout`, 3rd-party libs, manual subscriptions) needs `markForCheck()`, or should be refactored to
  observables/signals.
- **Default** is fine for small apps and quick prototypes. It's forgiving but checks everything every time.
- `detectChanges()` vs `markForCheck()`: `detectChanges` runs CD **now** for this view and its children.
  `markForCheck` only **schedules** (marks the path to root dirty) for the next tick. Prefer `markForCheck`.
- `ChangeDetectorRef.detach()` / `reattach()` give fully manual control (rarely needed).

## 3. Pitfalls
- `this.user.name = 'x'` with an OnPush child: the child stays stale. Use `this.user = { ...this.user, name: 'x' }`.
- `array.push()` into an `@Input` array: same problem. Use `[...arr, item]`.
- A button in the **parent** doesn't mark an OnPush **child** dirty. Events only mark the component whose
  template handles them, plus its ancestors.
- `setTimeout`/`subscribe` inside OnPush that assigns a field: invisible until something marks the view dirty.
- `ExpressionChangedAfterItHasBeenCheckedError` (dev mode only) means a binding changed during the check
  itself, for example a parent's value modified in a child's `ngAfterViewInit`. It's not OnPush-specific.
- **Testing**: `fixture.detectChanges()` on a fixture whose *root* is OnPush only works the first time, since
  the root isn't dirty afterwards. Test OnPush components through a Default host. The POC tests the whole
  page as host.

## 4. Interview Q&A
**Q1. What triggers change detection in an OnPush component?**
A new input reference, an event from its own template or children, the `async` pipe emitting, a signal it
reads in the template changing, or an explicit `markForCheck()`/`detectChanges()`. A zone tick alone isn't
enough.

**Q2. Why doesn't my OnPush child update when I change a property of the input object?**
OnPush compares input references with `Object.is`. Mutating keeps the same reference, so the child isn't
marked dirty. Replace the object immutably. (Even `ngOnChanges` doesn't fire in that case.)

**Q3. Difference between markForCheck and detectChanges?**
`markForCheck()` marks the view and all ancestors as dirty so the next tick checks them. It's cheap and safe.
`detectChanges()` synchronously runs CD on this view and its descendants now, even if not attached or not dirty.

**Q4. Why does the async pipe work well with OnPush?**
On each emission it stores the value and calls `markForCheck()`. It also unsubscribes on destroy. So OnPush +
`async` updates correctly without manual CD calls or leaks.

**Q5. How do signals change the CD story?**
Templates that read signals are tracked as reactive consumers. When a signal changes, Angular marks the
consuming view for check. In v16 a zone tick is still needed to actually run CD, but no `markForCheck` is
required. This is the foundation for future zoneless and "local" change detection.

**Q6. What does zone.js do, and what is NgZone.runOutsideAngular for?**
zone.js intercepts async tasks so Angular knows when to run `tick()`. `runOutsideAngular` executes code
(e.g. high-frequency `mousemove`, animation loops) without triggering CD. Re-enter with `zone.run()` when
the UI needs to update.

## 5. Code from the POC

Mutate vs replace (`change-detection/change-detection-page.component.ts`):
```ts
mutateUser(): void {
  this.user.name = `Ada (mutated ${++this.n})`;   // same reference -> OnPush child stays stale
}
replaceUser(): void {
  this.user = { ...this.user, name: `Grace (replaced ${++this.n})` }; // new reference -> both update
}
```
```html
<app-default-user-card [user]="user"></app-default-user-card>
<app-onpush-user-card [user]="user"></app-onpush-user-card>
```
```ts
@Component({
  selector: 'app-onpush-user-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>OnPush card: <strong class="name">{{ user.name }}</strong></p>`,
})
export class OnPushUserCardComponent {
  @Input({ required: true }) user!: User;
}
```

markForCheck (`change-detection/onpush-ticker.component.ts`):
```ts
updateLater(markForCheck: boolean): void {
  setTimeout(() => {
    this.value++;
    if (markForCheck) {
      this.cdr.markForCheck();
    }
  }, 500);
}
```

Plain field vs async pipe vs signal in OnPush (`change-detection/onpush-sources.component.ts` and
`cd-store.service.ts`):
```html
<li>plain field: {{ store.plainCount }}</li>
<li>async pipe: {{ store.count$ | async }}</li>
<li>signal: {{ store.countSignal() }}</li>
```
```ts
incrementPlain(): void { this.plainCount++; }                          // OnPush view NOT dirtied
incrementObservable(): void { this.count$.next(this.count$.value + 1); } // async pipe -> markForCheck
incrementSignal(): void { this.countSignal.update((c) => c + 1); }      // signal -> view marked dirty
```

What the specs assert (`change-detection/change-detection.spec.ts`):
```ts
click('button.mutate'); fixture.detectChanges();
expect(text('app-default-user-card .name')).toBe('Ada (mutated 1)');
expect(text('app-onpush-user-card .name')).toBe('Ada');            // stale

click('button.inc-plain'); fixture.detectChanges();
expect(text('app-onpush-sources .plain')).toBe('0');               // stale
click('button.inc-obs'); fixture.detectChanges();
expect(text('app-onpush-sources .async')).toBe('1');
expect(text('app-onpush-sources .plain')).toBe('1');               // caught up once view was dirty
```

## 6. Tests (`change-detection/change-detection.spec.ts`)
8 specs: mutate vs replace, `setTimeout` without and with `markForCheck` (`fakeAsync`), a late
`markForCheck` revealing the earlier silent change, and OnPush with plain field, `async` pipe and signal.
