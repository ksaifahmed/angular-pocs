# 06 - Template syntax additions and the structural-directive deprecation

| Feature | Introduced | Status at v19 | Status at v20 |
|---|---|---|---|
| `@let x = expr;` | 18.1 (developer preview) | **stable** | stable |
| `typeof` in expressions | 19.0 | stable | stable |
| Untagged template literals `` {{ `Hi ${name}` }} `` | 19.2 | stable | stable |
| Exponentiation `**` | 20.0 | n/a | stable |
| `in` operator | 20.0 | n/a | stable |
| `void` operator | 20.0 | n/a | stable |
| Tagged template literals `` {{ tag`...` }} `` | v20 line (per release notes) | n/a | compiles and works in 20.3 (POC test) |
| `NgIf`, `NgForOf`, `NgSwitch` (+ `NgSwitchCase`, `NgSwitchDefault`) | 2.0 | stable | **`@deprecated 20.0`** (typings) |
| Built-in control flow `@if` / `@for` / `@switch` | 17.0 | stable | stable, recommended |

POC: `features/template-syntax/template-syntax-demo.ts` (route `/template-syntax`) and `features/control-flow/*`
(route `/control-flow`). Every expression below is rendered in the POC and asserted in `template-syntax-demo.spec.ts`.

## 1. New expression syntax

### What it is

Angular template expressions are a *subset* of JavaScript. v19 and v20 closed several gaps:

```html
@let fullName = first() + ' ' + last();
@let total = price() * qty();

<p>{{ fullName }} owes {{ total }}</p>                         <!-- Ada Lovelace owes 20 -->
<p>{{ `Hello, ${fullName}!` }}</p>                             <!-- template literal -->
<p>{{ shout`hi ${first()}` }}</p>                               <!-- tagged literal: HI ADA -->
<p>{{ base() ** exp() }}</p>                                    <!-- 1024 -->
<p>{{ 'email' in profile() ? 'has email' : 'no email' }}</p>    <!-- in -->
<p>{{ typeof qty() }}</p>                                       <!-- number -->
<p [class]="`badge badge-${qty() > 2 ? 'many' : 'few'}`">...</p>
<input type="checkbox" (click)="void track('checkbox')" />     <!-- void -->
```

### Why `void` matters

When a template event handler **returns `false`**, Angular calls `preventDefault()` on the event. A method that
happens to return `false` can therefore silently cancel the default action. `void expr` discards the return value.
The POC proves it: `track()` returns `false`, but the checkbox still becomes checked because of `void`.

### What it replaces

- `@let` replaces `*ngIf="obs$ | async as value"` aliasing tricks, and repeated pipe or function calls.
- Template literals replace string concatenation and small "format" methods in the class.
- `**` replaces `Math.pow` wrappers, `in` replaces `hasOwnProperty` helpers, and `typeof` replaces `isString()` helpers.

### Pitfalls

- **Arrow functions are not supported** in Angular 20 templates. The POC first had `(click)="count.update(c => c + 1)"`,
  and `ng build` failed with `NG5002: Parser Error: Unexpected token >`. It was rewritten as `count.set(count() + 1)`.
- `@let` is read-only. You cannot reassign it from an event handler. Its scope is the current view and its children,
  and it cannot be used before it is declared.
- Inside a TypeScript template string (inline `template: \`...\``) you must escape backticks and `${` as
  `` \` `` and `\${`, or move the template to an `.html` file.
- Keep logic in `computed()`. Fancy template expressions are not memoised, apart from pure pipes.

## 2. `*ngIf` / `*ngFor` / `*ngSwitch` are deprecated (v20)

### What it is

The installed typings mark `NgIf`, `NgIfContext`, `NgForOf`, `NgForOfContext` and `NgSwitch` with `@deprecated 20.0`.
They still work in v20, and the deprecation means they can be removed in a future major release. The replacement
is the built-in control flow (v17+), which needs no imports and offers better type narrowing.
`@for` requires a `track` expression and is faster.

### Migration (done for real in the POC)

`features/control-flow/legacy/legacy-list.ts` uses the old directives. A copy was migrated *inside the container* with:

```bash
npx ng generate @angular/core:control-flow --path src/app/features/control-flow/migrated
# UPDATE src/app/features/control-flow/migrated/migrated-list.ts (1163 bytes)
```

Before:

```html
<ul *ngIf="users().length > 0; else empty">
  <li *ngFor="let u of users(); trackBy: trackById; let i = index">
    {{ i + 1 }}. {{ u.name }}
    <ng-container [ngSwitch]="u.role">
      <span *ngSwitchCase="'admin'">[admin]</span>
      <span *ngSwitchCase="'dev'">[developer]</span>
      <span *ngSwitchDefault>[other]</span>
    </ng-container>
  </li>
</ul>
<ng-template #empty><p>No users</p></ng-template>
```

After (schematic output, unedited). Note that it also emptied `imports: []`:

```html
@if (users().length > 0) {
  <ul>
    @for (u of users(); track trackById(i, u); let i = $index) {
      <li>
        {{ i + 1 }}. {{ u.name }}
        @switch (u.role) {
          @case ('admin') { <span>[admin]</span> }
          @case ('dev') { <span>[developer]</span> }
          @default { <span>[other]</span> }
        }
      </li>
    }
  </ul>
} @else {
  <p>No users</p>
}
```

`control-flow-demo.spec.ts` asserts both components render identical text, including the empty/else branch.

Clean-up after the schematic: `track trackById(i, u)` works, but `track u.id` is simpler, and the `trackById`
method can then be deleted.

### Pitfalls

- `@for` *requires* `track`. Use a stable id. `track $index` re-creates DOM when items are reordered.
- `NgTemplateOutlet`, `NgClass`, `NgStyle` and `AsyncPipe` are **not** deprecated. Only the structural control-flow directives are.
- Third-party libraries' templates may still use `*ngIf`. That is fine until a future major release removes them.

## Interview Q&A

**Q1. Why might `(click)="save()"` cancel a form submit, and how does v20 help?**
If `save()` returns `false`, Angular calls `preventDefault()`. Writing `(click)="void save()"` discards the return value.

**Q2. Name the template operators added in v19 and v20.**
v19 added `typeof` and (in 19.2) untagged template literals. v20 added `**`, `in`, `void` and tagged template literals.
`@let` became stable in v19.

**Q3. Are `*ngIf` and `*ngFor` removed in v20?**
No. They are deprecated (`@deprecated 20.0`). Migrate with `ng generate @angular/core:control-flow`.

**Q4. What is the difference between `trackBy` and `track`?**
`trackBy` was an optional function on `*ngFor`. `track` is a mandatory expression on `@for`, for example `track item.id`,
and forgetting it is a compile error, not a silent performance bug.

**Q5. Can you use arrow functions in templates in v20?**
No. The v20 parser rejects them (`NG5002`). Call a component method or use `signal.set(signal() + 1)`.

**Q6. When would you use `@let`?**
To name an intermediate value once, such as `@let user = user$ | async;` or a derived total, so it is not repeated
in several bindings. It is local to the template, read-only, and re-evaluated on every change detection.
