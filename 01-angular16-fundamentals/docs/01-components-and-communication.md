# 01 - Components, Templates, Binding, Communication, Lifecycle, Standalone vs NgModule

POC route: `/fundamentals` - code in `app/src/app/fundamentals/`.

## 1. Concepts

### Components and templates
A component is a TypeScript class with a `@Component` decorator that ties together a **selector**, a
**template** (HTML plus Angular syntax) and optional **styles** (scoped to the component through emulated
view encapsulation by default). Angular builds a tree of components. Change detection walks that tree and
keeps the DOM in sync with component state.

### Data binding (4 forms)
| Syntax | Direction | Example |
|---|---|---|
| `{{ expr }}` interpolation | class -> DOM text | `Hello, {{ name }}` |
| `[prop]="expr"` property binding | class -> DOM/child property | `[disabled]="!name"` |
| `(event)="handler($event)"` event binding | DOM/child -> class | `(input)="onNameInput($event)"` |
| `[(ngModel)]="x"` two-way ("banana in a box") | both | sugar for `[ngModel]="x" (ngModelChange)="x = $event"` |

Property binding targets **DOM properties**, not HTML attributes. Use `[attr.aria-label]` for attributes,
`[class.x]` / `[style.width.px]` for class and style.

### Component communication
| Relationship | Mechanism |
|---|---|
| Parent -> child | `@Input()` |
| Child -> parent | `@Output()` + `EventEmitter` |
| Siblings / far apart | shared service (Subject/BehaviorSubject, or a signal) |
| Parent needs child API | `@ViewChild` / template ref variable `#child` |

**New in v16**:
- `@Input({ required: true })`: the compiler reports an error if a parent doesn't bind the input.
- `@Input({ transform: booleanAttribute })` (16.1): converts the raw value, so `<x highlighted>` means `true`.
  `numberAttribute` also exists.
- Router inputs (`withComponentInputBinding()`) can bind route params to inputs. The POC doesn't use this.

### Lifecycle hooks (the ones interviewers ask about)
Order: `constructor` -> `ngOnChanges` (only if the component has bound inputs, and before every input change) ->
`ngOnInit` (once) -> `ngDoCheck` -> `ngAfterContentInit/Checked` -> `ngAfterViewInit/Checked` -> ... ->
`ngOnDestroy`.

- **constructor**: DI only. Inputs are *not* set yet.
- **ngOnChanges(changes: SimpleChanges)**: has `previousValue`, `currentValue` and `firstChange`. It only fires
  when the input **reference** changes. Mutating an object does not trigger it.
- **ngOnInit**: runs once, after the first `ngOnChanges`. Put initialization that needs inputs here.
- **ngOnDestroy**: cleanup (unsubscribe, clear timers, detach listeners).

### Standalone components vs NgModules
Standalone components (stable since v15, still opt-in in v16 with `standalone: true`) declare their own
dependencies in `imports: []`, so they don't need a module. In v16 the CLI's `--standalone` flag scaffolds an
app with `bootstrapApplication` + `app.config.ts`, with no `AppModule`.

Interop works both ways:
- a standalone component can `import` an NgModule (the POC imports `LegacyGreetingModule`);
- an NgModule can `import` a standalone component.

A non-standalone component must be **declared** in exactly one NgModule and is only usable through that
module's `exports`.

### DestroyRef and takeUntilDestroyed (v16)
`DestroyRef` is an injectable handle with `onDestroy(cb)`. `takeUntilDestroyed()` from
`@angular/core/rxjs-interop` completes an observable when the surrounding component, directive, pipe or
service is destroyed. You can call it without arguments **only in an injection context** (constructor, field
initializer, `inject()` time). Elsewhere, pass a `DestroyRef`: `takeUntilDestroyed(this.destroyRef)`.

## 2. When / why / trade-offs
- **@Input/@Output** fit direct parent/child links. They are explicit and easy to test, but passing data
  through many layers ("prop drilling") gets noisy. Switch to a service when that happens.
- **Shared service + BehaviorSubject** suits cross-tree state. It's a simple store. Expose `asObservable()`
  so only the service can push values. The trade-off is hidden coupling: any component can inject it.
- **Standalone** means less boilerplate, clearer dependencies, better tree-shaking, and simple lazy loading with
  `loadComponent`. Keep NgModules for legacy code or libraries that still ship modules.
- **takeUntilDestroyed** removes the `destroy$` Subject boilerplate and is harder to get wrong.

## 3. Pitfalls
- Reading `@Input` values in the constructor gives `undefined`.
- Mutating an input object doesn't fire `ngOnChanges` and doesn't refresh an OnPush child (see doc 03).
- Calling `takeUntilDestroyed()` without arguments in `ngOnInit` throws NG0203 (not an injection context).
- Putting `takeUntilDestroyed` *before* operators like `switchMap` in the pipe can leak inner subscriptions.
  Keep it last.
- `EventEmitter` is a Subject. Don't use it in services, use a plain `Subject`.
- Forgetting `NgIf`/`NgFor` (or `CommonModule`) in a standalone component's `imports` gives "Can't bind to
  'ngForOf'".

## 4. Interview Q&A
**Q1. What's the difference between the constructor and ngOnInit?**
The constructor is a TypeScript feature that Angular calls during DI, before any inputs are bound. `ngOnInit` is
a lifecycle hook that runs once, after the first `ngOnChanges`, when inputs are available. Do DI and trivial
field setup in the constructor. Do input-dependent initialization in `ngOnInit`.

**Q2. When does ngOnChanges fire, and when doesn't it?**
Before `ngOnInit`, and whenever a **bound @Input reference** changes. It doesn't fire for components with no
bound inputs, for mutations inside an object or array, or when you set a property directly on the instance
(`componentRef.setInput()` does trigger it).

**Q3. What does `@Input({ required: true })` give you?**
A compile-time check (template type checking) that the parent provides the input. It replaces runtime checks
in `ngOnInit`. It doesn't stop the value from being `undefined` if the parent binds `undefined`.

**Q4. How do sibling components communicate?**
Through a common parent (Inputs and Outputs), or more commonly through a shared injectable service that holds
state in a `BehaviorSubject` (or a signal). Consumers read it with the `async` pipe.

**Q5. Standalone vs NgModule: can they be mixed?**
Yes. Standalone components import NgModules directly (`imports: [LegacyGreetingModule]`), and NgModules can
import standalone components. A component is either standalone or declared in exactly one module, never both.

**Q6. How do you avoid subscription leaks in v16?**
Use the `async` pipe, or `takeUntilDestroyed()` (in an injection context, or with an explicit `DestroyRef`).
For one-off cleanups use `inject(DestroyRef).onDestroy(...)`. In older code: a `destroy$` Subject +
`takeUntil(destroy$)` + `ngOnDestroy`.

## 5. Code from the POC

Required input, transformed input and output (`fundamentals/child-card.component.ts`):
```ts
export class ChildCardComponent {
  @Input({ required: true }) title!: string;
  @Input() count = 0;
  @Input() step = 1;
  @Input({ transform: booleanAttribute }) highlighted = false;

  @Output() readonly increment = new EventEmitter<number>();
}
```
Parent usage (`fundamentals/fundamentals-page.component.ts`). Dropping `title=` causes a compile error:
```html
<app-child-card title="Child A" [count]="total" (increment)="onIncrement($event)"></app-child-card>
<app-child-card title="Child B" [count]="total" [step]="5" highlighted (increment)="onIncrement($event)"></app-child-card>
```

Shared service (`fundamentals/counter.service.ts`):
```ts
@Injectable({ providedIn: 'root' })
export class CounterService {
  private readonly countSubject = new BehaviorSubject<number>(0);
  readonly count$ = this.countSubject.asObservable();
  increment(by = 1): void { this.countSubject.next(this.countSubject.value + by); }
  reset(): void { this.countSubject.next(0); }
}
```
The buttons sibling writes and the display sibling reads with `{{ counter.count$ | async }}`
(`fundamentals/counter-siblings.component.ts`).

Lifecycle logging (`fundamentals/lifecycle-demo.component.ts`):
```ts
ngOnChanges(changes: SimpleChanges): void {
  const c = changes['value'];
  if (c) {
    this.logger.log(`ngOnChanges value: ${JSON.stringify(c.previousValue)} -> ${JSON.stringify(c.currentValue)} (first: ${c.firstChange})`);
  }
}
ngOnInit(): void { this.logger.log('ngOnInit'); }
ngOnDestroy(): void { this.logger.log('ngOnDestroy'); }
```
The test (`lifecycle-demo.component.spec.ts`) asserts this exact log order:
`constructor`, `ngOnChanges value: undefined -> "a" (first: true)`, `ngOnInit`, ..., `ngOnDestroy`.

DestroyRef and takeUntilDestroyed (`fundamentals/destroy-ref-demo.component.ts`):
```ts
constructor() {
  interval(1000).pipe(takeUntilDestroyed()).subscribe(() => this.ticks++);
  inject(DestroyRef).onDestroy(() => (this.cleanedUp = true));
}
```

NgModule feature used from a standalone component (`fundamentals/legacy-module/legacy-greeting.module.ts`):
```ts
@NgModule({
  declarations: [LegacyGreetingComponent],
  imports: [CommonModule],
  exports: [LegacyGreetingComponent],
})
export class LegacyGreetingModule {}
```
```ts
@Component({ standalone: true, imports: [/* ... */ LegacyGreetingModule], /* ... */ })
export class FundamentalsPageComponent {}
```

Bootstrapping without AppModule (`src/main.ts`, `app/app.config.ts`, `app/app.routes.ts`):
```ts
bootstrapApplication(AppComponent, appConfig);
// app.config.ts
export const appConfig: ApplicationConfig = { providers: [provideRouter(routes)] };
// app.routes.ts - lazy standalone route
{ path: 'fundamentals', loadComponent: () => import('./fundamentals/fundamentals-page.component').then((m) => m.FundamentalsPageComponent) }
```

## 6. Tests
- `fundamentals/child-card.component.spec.ts`: host-component testing of inputs, the `booleanAttribute`
  transform, outputs and `componentRef.setInput`.
- `fundamentals/lifecycle-demo.component.spec.ts`: hook order, and that `ngOnInit` runs only once.
- `fundamentals/counter.service.spec.ts`: BehaviorSubject semantics and sibling communication in the DOM.
- `fundamentals/destroy-ref-demo.component.spec.ts`: the interval stops after destroy (`fakeAsync` would fail
  on a leaked periodic timer).
- `fundamentals/fundamentals-page.component.spec.ts`: binding, output aggregation, the log UI, the NgModule
  component in a standalone page, and the module used from TestBed.
