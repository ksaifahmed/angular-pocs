# 09: Template syntax additions (v21 / v22)

Everything on this page **compiles with Angular 22.3 and is covered by a passing test** in
`template-syntax-demo.spec.ts` (8 tests). The 22.3 compiler's expression lexer keywords are
`var let as null undefined true false if else this typeof void in instanceof`. Its AST has `ArrowFunction`,
`SpreadElement`, `TemplateLiteral`, `TaggedTemplateLiteral` and `RegularExpressionLiteral` nodes. The supported
blocks are `@if @else @for @switch @case @default @empty @defer @placeholder @loading @boundary @error @content`.

| Syntax | Example | Notes |
|---|---|---|
| Arrow functions | `{{ words().filter((w) => w.length > 2).join(' ') }}` and `(click)="list.update((l) => [...l, x])"` | single expression only. Multi-line bodies give *"Multi-line arrow functions are not supported. If you meant to return an object literal, wrap it with parentheses."* |
| Spread | `[...a(), ...b()]`, `{ ...user(), role: 'owner' }` | array and object |
| `instanceof` | `@if (err() instanceof ApiError)` | the class must be a component member (`protected readonly ApiError = ApiError`) |
| Comments inside tags | `<button /* note */ (click)="go()" // note >` | v22. The `/* */` and `//` forms are verified. I did not test the HTML-comment-between-attributes form that one article shows |
| `@default never;` | `@switch (kind) { @case ('a') {…} @default never; }` | type-checks exhaustiveness (TCB emits `const x: never = value`). Must be last, no body |
| `@boundary` / `@error` | see below | error boundary. Not mentioned in the v22.0 articles, but present and working in 22.3 |
| Also (earlier versions) | template literals `` `${a}` `` (19.2), `**`, `in`, `void` (20), `typeof` (19), `@let` (18.1) | all used in the POC |

**Not demoed:** the `@content(name; let item)` block. It exists in the 22.3 parser ("@content block must have one
or two parameters"), but I didn't verify how it is consumed, so it is listed as unverified.

## What it replaces
- Arrow functions, spread and instanceof: component methods or `computed`s written only to transform data for the
  template (`get activeItems()`), or pure pipes.
- `@default never`: runtime "unreachable" branches, or no exhaustiveness check at all.
- `@boundary`: global `ErrorHandler`s, or wrapping failing children in try/catch from TS. Before this, one throwing
  child broke the whole view.

## When and why
- Small, local transforms in the template are fine. Heavy logic still belongs in `computed()`, which is memoised.
  A template expression re-runs on every check of that view.
- Use `@default never` with discriminated unions to get compile errors when a new variant is added.
- Use `@boundary` around widgets that can fail (third-party, data-driven) so a failure stays local and the user can
  recover through `$reset`.

## Pitfalls
- **Narrowing needs a stable expression.** `@switch (shape().kind) { … @default never; }` failed to compile with
  `TS2322: Type '"circle" | "square"' is not assignable to type 'never'`, because a signal call doesn't narrow.
  The fix is to store it first with `@let kind = shape().kind;` and then `@switch (kind)`.
- `instanceof X` and arrow functions can only reference component members, not imports.
- Arrow functions created in templates are new function instances on each evaluation. Don't pass them as
  inputs that are compared by reference.
- `@error` context variables are only `$error` and `$reset` (`let e = $error, r = $reset`). Anything else is a
  compile error.
- In tests, the error caught by a boundary was still reported to `ErrorHandler`, so the test swaps in a no-op
  ErrorHandler. I inferred this to be safe rather than verifying it; without the swap the test may still pass.

## Interview Q&A
**Q1. Can you use arrow functions in Angular templates?**
A. Yes, in v22 (verified in 22.3), with single-expression bodies only, both in bindings and listeners.

**Q2. How do you make a template `@switch` exhaustive?**
A. Use `@default never;` as the last case. The type-checker then errors if a union member isn't handled. Switch on a
narrowable expression, such as a `@let` variable.

**Q3. How can a template catch a rendering error from a child?**
A. Wrap it in `@boundary { … } @error (let e = $error, r = $reset) { … }`. Calling `r()` re-renders the primary
content.

**Q4. Why does `instanceof` need the class exposed on the component?**
A. Template expressions resolve identifiers against the component instance and template variables, not against
module imports.

**Q5. Should you now move logic into templates?**
A. No. These are conveniences for small transforms. `computed()` is memoised and testable, while template
expressions re-run on each check of that view.

## POC code (`app/src/app/features/template-syntax/template-syntax-demo.html`)

```html
<p id="arrow">{{ words().filter((w) => w.length > 2).map((w) => w.toUpperCase()).join(' ') }}</p>
<button (click)="words.update((ws) => [...ws, 'new'])">add word</button>

<p id="spread-array">{{ [...base(), ...extra()].join(', ') }}</p>
@let promoted = { ...user(), role: 'owner' };

@if (failure() instanceof ApiError) { API error } @else { other error }

<button
  type="button"
  /* block comment between attributes */
  (click)="n.set(n() + 1)" // line comment
>n ** 2 = {{ n() ** 2 }}, typeof n: {{ typeof n() }}, 'name' in user: {{ 'name' in user() }}</button>

@let kind = shape().kind;
@switch (kind) {
  @case ('circle') { circle }
  @case ('square') { square }
  @default never;
}

@boundary {
  @if (showBoom()) { <app-boom /> } @else { <p id="boundary-ok">all good</p> }
} @error (let e = $error, r = $reset) {
  <p class="error">Caught: {{ e }}</p>
  <button (click)="showBoom.set(false); r()">reset</button>
}
```
