# 01 - Built-in control flow: `@if`, `@for`, `@switch`

| | |
|---|---|
| Introduced | Angular **17.0** |
| Status | developer preview in 17, **stable in 18.0** |
| Replaces | `*ngIf`, `*ngFor`, `[ngSwitch]`/`*ngSwitchCase`/`*ngSwitchDefault` (still supported in 17/18 - not removed) |
| Migration | `ng generate @angular/core:control-flow` |
| POC | route `/control-flow` - `app/src/app/features/control-flow/` |

## What it is

Control flow is now **part of the template language**, compiled directly by the Angular compiler, instead of
being structural directives from `CommonModule`. The syntax uses `@` blocks with `{ }` bodies:

- `@if (expr) { } @else if (expr) { } @else { }` - with `as` aliasing: `@if (user(); as u) { ... }`
- `@for (item of items; track item.id) { } @empty { }` - with implicit variables
  `$index`, `$count`, `$first`, `$last`, `$even`, `$odd`, aliased via `let i = $index, ...`
- `@switch (expr) { @case (value) { } @default { } }`

## Why it exists / what it improves

1. **No imports.** Built in - nothing to add to a standalone component's `imports` (no `NgIf`/`NgFor`/`CommonModule`).
2. **`track` is mandatory in `@for`.** The #1 `*ngFor` performance bug (forgetting `trackBy`, re-creating all DOM on every
   new array) is now impossible to write by accident. `track` takes an *expression*, not a function reference.
3. **`@empty`** - no extra `*ngIf="items.length === 0"`.
4. **Real `else if`** - no nested `ng-template`s.
5. **Better type narrowing** - `@if (x.kind === 'a')` narrows `x` inside the block, and `@switch` narrows per `@case`
   (structural directives could not do this without `ngTemplateContextGuard` tricks).
6. **Faster** - the `@for` diffing algorithm is new and the runtime avoids directive instantiation; Angular reported up to
   ~90% faster loops in some benchmarks (vendor claim - not measured by this POC).
7. **Smaller bundles** - no `NgIf/NgFor/NgSwitch` code shipped when you don't use them.
8. Required for zoneless-friendly, signal-based templates going forward (and a prerequisite for `@defer`'s block syntax family).

## When to use

Always, for new code in 17+. For existing code, migrate gradually with the schematic - both syntaxes can live in the
same app and even in the same template.

## Code from the POC

`control-flow.component.html` (signals as the data source):

```html
@if (!loggedIn()) {
  <p class="status">Please log in.</p>
} @else if (role() === 'admin') {
  <p class="status">Welcome, administrator.</p>
} @else {
  <p class="status">Welcome, {{ role() }}.</p>
}

<!-- `as` alias: capture an expression result once -->
@if (remaining(); as count) {
  <p class="remaining">{{ count }} task(s) remaining</p>
} @else {
  <p class="remaining">All done!</p>
}

@switch (role()) {
  @case ('admin') { <p class="perm">Full access</p> }
  @case ('editor') { <p class="perm">Can edit content</p> }
  @case ('viewer') { <p class="perm">Read-only</p> }
  @default { <p class="perm">No access</p> }
}

@for (todo of todos(); track todo.id; let i = $index, first = $first, last = $last, count = $count) {
  <li class="todo" [attr.data-id]="todo.id" [class.first]="first" [class.last]="last">
    <input type="checkbox" [checked]="todo.done" (change)="toggle(todo.id)" />
    {{ i + 1 }}/{{ count }} - {{ todo.title }}
  </li>
} @empty {
  <li class="empty">Nothing to do</li>
}
```

Note the component's `imports` contains no `CommonModule`/`NgIf`/`NgFor`.

### Before / after - real output of the migration schematic

`legacy-control-flow.component.html` (v16 style, **before**):

```html
<p *ngIf="loggedIn; else loginPrompt">Welcome, {{ role }}.</p>
<ng-template #loginPrompt><p>Please log in.</p></ng-template>

<div [ngSwitch]="role">
  <p *ngSwitchCase="'admin'">Full access</p>
  <p *ngSwitchCase="'editor'">Can edit content</p>
  <p *ngSwitchCase="'viewer'">Read-only</p>
  <p *ngSwitchDefault>No access</p>
</div>

<ul>
  <li *ngFor="let todo of todos; let i = index; trackBy: trackById">{{ i + 1 }}. {{ todo.title }}</li>
</ul>
<p *ngIf="todos.length === 0">Nothing to do</p>
```

An identical copy was placed in `features/control-flow/migrated/` and this was run **inside the container**:

```bash
npx ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated --format
```

Result, `migrated/migrated-control-flow.component.html` (**after**, unedited schematic output):

```html
@if (loggedIn) {
  <p>Welcome, {{ role }}.</p>
} @else {
  <p>Please log in.</p>
}

<div>
  @switch (role) {
    @case ('admin') {
      <p>Full access</p>
    }
    @case ('editor') {
      <p>Can edit content</p>
    }
    @case ('viewer') {
      <p>Read-only</p>
    }
    @default {
      <p>No access</p>
    }
  }
</div>

<ul>
  @for (todo of todos; track trackById(i, todo); let i = $index) {
    <li>{{ i + 1 }}. {{ todo.title }}</li>
  }
</ul>
@if (todos.length === 0) {
  <p>Nothing to do</p>
}
```

and in the `.ts` file the schematic changed `imports: [NgIf, NgFor, NgSwitch, NgSwitchCase, NgSwitchDefault]` to
`imports: []` and deleted the now-unused `@angular/common` import.

Observations worth mentioning in an interview:
- The `<ng-template #loginPrompt>` was inlined into `@else`.
- `trackBy: trackById` became `track trackById(i, todo)` - it keeps calling your function. Simplifying to `track todo.id` is a manual follow-up.
- The `<div [ngSwitch]>` wrapper element is kept (the schematic preserves DOM structure), only the directive is removed.
- The `*ngIf="todos.length === 0"` was **not** turned into `@empty` - the schematic doesn't infer intent.

Schematic options (from `@angular/core/schematics/ng-generate/control-flow-migration/schema.json`): `--path` (default `./`) and `--format` (default `true`).

### Tests (`control-flow.component.spec.ts`)

- `@if`/`@else if`/`@else` - exactly one branch in the DOM for each state; `as` alias falls to `@else` when the value is `0`.
- `@switch` - each role renders its `@case`, `guest` hits `@default`.
- `@for` - `$index/$count/$first/$last`; `@empty` after `clear()`.
- **`track` identity** - after `reverse()` the `<li data-id="1">` is the *same DOM node object* (moved, not re-created);
  after an immutable update (`{...t, done: !t.done}`) the row with the same id keeps its node.
- legacy vs migrated components render identical text.

## Migration notes

- Requires Angular 17+. The schematic is in `@angular/core`, so `ng update` is not needed to run it - `ng g @angular/core:control-flow`.
- Run it per folder (`--path`) to keep PRs reviewable.
- After migrating, remove now-unused `CommonModule` imports (the schematic removes the specific directives it replaced).
- `*ngIf`/`*ngFor`/`ngSwitch` are **not deprecated in 17/18** (they were deprecated later, in v20 - outside what this POC verifies) - mixing is fine.
- Templates containing literal `@`, `{` or `}` text must escape them (`&#64;`, `&#123;`, `&#125;`) since 17 - see the
  headings in this POC's templates.

## Pitfalls

- `track` is required; `track $index` compiles but defeats the purpose for lists that reorder/insert (DOM is reused by
  position, so component state/focus "moves" to the wrong item). Use a stable id.
- `track` is an expression evaluated per item, so `track item` (identity) re-creates DOM when you replace objects immutably.
- `@if (x; as y)` - `y` is only in scope inside the `@if` block, not the `@else`.
- `@switch` uses `===` comparison; there is no fall-through between `@case` blocks in 17/18, and no `break`.
- `@for` does not support iterating objects - use `| keyvalue`.

## Interview Q&A

**Q1. Why did Angular replace `*ngFor` with `@for`?**
Built into the compiler, so no import; `track` is mandatory, fixing the most common perf bug; faster diffing;
`@empty` block; better type checking. `*ngFor` still works in 17/18.

**Q2. What's the difference between `trackBy` and `track`?**
`trackBy` takes a *function reference* `(index, item) => key` and was optional. `track` takes an *expression*
(`track item.id`, `track $index`) evaluated in template scope, and is mandatory.

**Q3. Is the new control flow stable?**
Developer preview in 17.0, stable in 18.0.

**Q4. How do you migrate a large app?**
`ng g @angular/core:control-flow --path <folder>`, folder by folder; review `track trackByFn(...)` outputs and
`*ngIf` + length checks that could become `@empty`; remove unused `CommonModule` imports; run tests.

**Q5. What implicit variables does `@for` expose?**
`$index`, `$count`, `$first`, `$last`, `$even`, `$odd` - alias them with `let i = $index`.

**Q6. Can `@if` narrow types?**
Yes - e.g. `@if (shape.kind === 'circle') { {{ shape.radius }} }` type-checks under `strictTemplates`; `*ngIf` couldn't narrow without guards.
