# 03 - Signal inputs, `model()`, `output()` and signal queries

| API | Introduced | Status in 17.x / 18.x | Replaces |
|---|---|---|---|
| `input()`, `input.required()` | **17.1** | developer preview (stable in 19) | `@Input()`, `@Input({ required: true })` |
| `model()`, `model.required()` | **17.2** | developer preview (stable in 19) | `@Input() x` + `@Output() xChange` pair |
| `viewChild()`, `viewChild.required()`, `viewChildren()` | **17.2** | developer preview (stable in 19) | `@ViewChild`, `@ViewChildren` |
| `contentChild()`, `contentChild.required()`, `contentChildren()` | **17.2** | developer preview (stable in 19) | `@ContentChild`, `@ContentChildren` |
| `output()` | **17.3** | developer preview (stable in 19) | `@Output() x = new EventEmitter()` |
| `outputFromObservable()`, `outputToObservable()` (`@angular/core/rxjs-interop`) | **17.3** | developer preview | `@Output() x = someSubject` |

Verified in `@angular/core@18.2.14` typings: `input`, `model`, `output`, `viewChild`, `contentChild`,
`outputFromObservable`, `outputToObservable` carry `@developerPreview`; `viewChildren`/`contentChildren` exist
with no JSDoc tag (the Angular docs list them as developer preview in 17/18).

POC: route `/signals` - `app/src/app/features/signals/`.

## What it is

Function-based replacements for the decorator APIs. Each returns a **signal** (or, for `output`, an
`OutputEmitterRef`), so component state becomes reactive end-to-end:

- `input<T>(default?, { alias?, transform? })` -> `InputSignal<T>` (read-only: no `.set()`)
- `input.required<T>(opts?)` -> must be bound; reading before binding throws **NG0950**
- `model<T>(default?)` -> `ModelSignal<T>` - writable; `.set()` in the child emits `<name>Change` so `[(name)]` works
- `output<T>({ alias? })` -> `OutputEmitterRef<T>` with `.emit()` and `.subscribe()` (not an RxJS Subject)
- `viewChild(locator, { read? })` -> `Signal<T | undefined>`; `viewChild.required` -> `Signal<T>`
- `viewChildren(locator)` -> `Signal<ReadonlyArray<T>>` (no `QueryList`, no `changes` observable)
- `contentChild` / `contentChildren` - same for projected content (`descendants` option on `contentChildren`)

## Why

- **Derived state without lifecycle hooks**: `double = computed(() => this.start() * 2)` replaces `ngOnChanges` / setters.
- **Type safety**: required-ness is part of the type; `input.required<number>()` is `number`, not `number | undefined` + `!`.
- **Zoneless readiness**: template reads of signals are what tells Angular which views to refresh (see [05](05-zoneless.md)).
- **Queries are available as signals** - no `ngAfterViewInit` / `ngAfterContentInit` timing games, no `static: true`.
- `output()` aligns outputs with the signal-API style and removes the RxJS dependency from the simple case.

## Code from the POC

### `counter.component.ts` - input / input.required / transform / alias / output

```ts
export class CounterComponent {
  readonly start = input.required<number>();
  readonly step = input(1, { transform: numberAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly label = input('Counter', { alias: 'counterLabel' });

  readonly double = computed(() => this.start() * 2);

  readonly changed = output<CounterChange>();

  change(direction: 1 | -1) {
    const previous = this.start();
    this.changed.emit({ previous, next: previous + direction * this.step() });
  }
}
```

Used as `<app-counter [start]="count()" step="2" counterLabel="Main" (changed)="onChanged($event)" />` and
`<app-counter [start]="100" disabled counterLabel="Disabled" />` (attribute strings converted by the transforms).

### The same component the v16 way - `legacy-counter.component.ts`

```ts
export class LegacyCounterComponent implements OnChanges {
  @Input({ required: true }) start!: number;      // required inputs: v16.0
  @Input({ transform: numberAttribute }) step = 1; // input transforms: v16.1
  @Output() changed = new EventEmitter<number>();
  double = 0;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['start']) this.double = this.start * 2;   // derived state needs a hook
  }
}
```

### `rating.component.ts` - `model()` two-way binding

```ts
@Component({
  selector: 'app-rating',
  template: `
    @for (star of stars; track star) {
      <button class="star" [class.on]="star <= value()" (click)="value.set(star)">&#9733;</button>
    }
    <button class="clear" (click)="value.set(0)">clear</button>`,
})
export class RatingComponent {
  readonly value = model(0);
  readonly stars = [1, 2, 3, 4, 5];
}
```

Parent: `<app-rating [(value)]="rating" />` where `rating = signal(2)` - passing the **WritableSignal itself** (no `()`).
A plain field also works with `[(value)]="plainField"`.

### `signals-demo.component.ts` - view queries

```ts
readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
readonly firstCounter = viewChild.required(CounterComponent);
readonly allCounters = viewChildren(CounterComponent);
readonly counterLabels = computed(() => this.allCounters().map((c) => c.label()).join(', '));

focusName() { this.nameInput()?.nativeElement.focus(); }
```

### `panel.component.ts` - content queries

```ts
readonly title = contentChild<ElementRef<HTMLElement>>('panelTitle');
readonly counters = contentChildren(CounterComponent);
readonly titleText = computed(() => this.title()?.nativeElement.textContent?.trim() ?? '(none)');
```

### Router + signal input

`provideRouter(routes, withComponentInputBinding())` binds route/query params to inputs - including signal inputs:
`readonly tab = input<string>('inputs');` receives `?tab=queries` (tested in `app.routes.spec.ts`).

### Tests (`signals.spec.ts`)

- `input.required` read before binding -> `toThrowError(/NG0950/)`.
- `fixture.componentRef.setInput('counterLabel', ...)` - **setInput uses the public alias**.
- Transforms: `setInput('step', '3')` -> `step() === 3`; `setInput('disabled', '')` -> `true`.
- `output()` - `component.changed.subscribe(...)`; the parent-owned input does not change by itself.
- `model()` - host component with `[(value)]="rating"`: child click updates the parent signal and vice-versa; `value.subscribe()` emits.
- `viewChildren` count changes when `@for` adds counters; `viewChild.required` resolves; `contentChild/contentChildren` see projected nodes.

## Migration notes

- No official schematic in 17/18 (signal-input / output / queries migrations ship from v19). Migrate by hand:
  `@Input() x: T` -> `x = input<T>()`; template usages `x` -> `x()`; `ngOnChanges` -> `computed()` / `effect()`.
- `@Input` and signal inputs can be mixed in the same component.
- `@Output() xChange` + `@Input() x` pairs -> `x = model()`.
- `EventEmitter` outputs that are piped from observables -> `outputFromObservable(obs$)`.

## Pitfalls

- **Inputs are read-only** - `this.start.set()` doesn't exist. Use `model()` or local `linkedSignal`-style state (`linkedSignal` is v19+, not in 18).
- **NG0950 timing**: a required input has no value until the first binding pass. Don't read it in the constructor or in
  field initializers. **Hit in this POC**: a parent `computed()` that reduced over `child.start()` for children obtained
  via `viewChildren()` threw NG0950, because the parent template binding is evaluated *before* children created inside
  an `@for` (embedded views) receive their inputs. The fix was to read a non-required input instead (and in general:
  don't make parent bindings depend on children's required inputs).
- `[(value)]="rating()"` is wrong - pass the signal (`rating`), not its value.
- Queries return `undefined` before the view is created; use `.required` only when the element is not behind `@if`/`@defer`.
- `viewChildren` returns a `ReadonlyArray`, not `QueryList` - no `.changes`; use `computed`/`effect`.
- `output()` is not an Observable; use `outputToObservable()` if you need RxJS operators.
- `setInput()` in tests must use the alias (public name), not the class property name.

## Interview Q&A

**Q1. What's the difference between `input()` and `model()`?**
`input()` is a read-only signal owned by the parent; `model()` is writable from the child and emits `<name>Change`, enabling `[(name)]`.

**Q2. How do you replace `ngOnChanges` with signal inputs?**
`computed()` for derived values; `effect()` for side effects reacting to input changes.

**Q3. What happens if a parent doesn't bind an `input.required()`?**
Compile-time template error for static usage; at runtime reading it before a value exists throws NG0950.

**Q4. Is `output()` an `EventEmitter`?**
No - it returns `OutputEmitterRef<T>` with `emit`/`subscribe`; for RxJS interop use `outputFromObservable` / `outputToObservable`.

**Q5. What advantages do signal queries have over `@ViewChild`?**
Reactive (usable in `computed`), no `static` flag, no `ngAfterViewInit` timing, `.required` typing, no `QueryList`.

**Q6. Were these stable in Angular 18?**
No - all developer preview in 17.x and 18.x; stable in 19.
