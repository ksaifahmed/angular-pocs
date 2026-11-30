# 01 - `linkedSignal()`

| | |
|---|---|
| Introduced | Angular 19.0 |
| Status at v19 | experimental (developer preview later in the 19.x line) |
| Status at v20 | **stable**: `@publicApi 20.0` in `@angular/core` typings |
| POC | `app/src/app/features/linked-signal/linked-signal-demo.ts` (+ `.spec.ts`), route `/linked-signal` |

## What it is

`linkedSignal` creates a **writable** signal whose value is **derived from other signals, and reset
whenever they change**. Between resets you can call `set()` or `update()` on it, just like a normal `signal()`.

Think of it as "a `computed` you are allowed to override until its inputs change."

```ts
const options = signal(['std', 'exp']);
const selected = linkedSignal(() => options()[0]); // 'std'
selected.set('exp');                                // user picks 'exp'
options.set(['intl', 'exp']);                       // source changed -> reset to 'intl'
```

## What it replaces

Before v19 you had three awkward choices:
1. A `signal` plus an `effect` that writes into it when the source changes. This is discouraged:
   it causes an extra change detection pass, can produce glitches, and needed `allowSignalWrites` before v19.
2. A `computed` together with a separate "override" signal, merged in another `computed`.
3. `ngOnChanges` or input setters that reset local state.

`linkedSignal` does all of this in one synchronous, glitch-free primitive.

## Two forms

```ts
// 1. Shorthand - the computation reads its own dependencies
readonly selectedShorthand = linkedSignal(() => this.options()[0]);

// 2. Explicit source + computation(source, previous)
readonly selectedSmart = linkedSignal<ShippingOption[], ShippingOption>({
  source: this.options,
  computation: (newOptions, previous) =>
    newOptions.find((o) => o.id === previous?.value.id) ?? newOptions[0],
});
```

- `previous` is `undefined` on the first run. After that it is `{ source, value }`: the previous source
  value and the previous value of the linked signal, **including any value you set manually**.
- Both forms accept an `equal` option. The typings show `linkedSignal<D>(computation, options?: { equal?, debugName? })`
  and `linkedSignal<S, D>({ source, computation, equal?, debugName? })`.

## When and why to use it

- A selection that must stay valid when the list of options changes (the POC's shipping options).
- A pagination index that resets to 1 when the search query changes:
  ```ts
  readonly page = linkedSignal({ source: this.query, computation: () => 1 });
  ```
- Local editable copies of an `input()`, such as a form draft initialised from `input.required<User>()`,
  that reset when the parent passes a new value.
- The writable `value` of a `resource` behaves the same way: it is linked to the loader result (see doc 02).

## Migration notes

- In v19 it was experimental. Code written against 19.0 still compiles on v20, and no rename was needed.
- Replace the "effect writes a signal" pattern:
  ```ts
  // before
  selected = signal(this.options()[0]);
  constructor() { effect(() => this.selected.set(this.options()[0])); }
  // after
  selected = linkedSignal(() => this.options()[0]);
  ```

## Pitfalls

- The **computation must be pure**. It runs lazily when the signal is read, not when the source changes.
- **Every** signal read in the computation counts as a dependency, in both forms. The 20.3 implementation
  runs `source()` and `computation()` inside the same reactive context, so in the explicit form a signal read in
  `computation` also triggers a recompute. Wrap reads that should not cause a reset in `untracked()`.
- A manual `set()` is lost on the next source change. That is the point of `linkedSignal`, but if the
  user's choice must survive, use `previous` as in the "smart" example.
- If the source emits an *equal* value (by its `equal` function), no reset happens.

## Code from the POC

`app/src/app/features/linked-signal/linked-signal-demo.ts` (abridged):

```ts
export class LinkedSignalDemo {
  readonly options = signal<ShippingOption[]>(DOMESTIC);
  readonly selectedShorthand = linkedSignal(() => this.options()[0]);
  readonly selectedSmart = linkedSignal<ShippingOption[], ShippingOption>({
    source: this.options,
    computation: (newOptions, previous) =>
      newOptions.find((o) => o.id === previous?.value.id) ?? newOptions[0],
  });
  readonly query = signal('');
  readonly page = linkedSignal({ source: this.query, computation: () => 1 });

  setRegion(region: 'domestic' | 'international') {
    this.options.set(region === 'domestic' ? DOMESTIC : INTERNATIONAL);
  }
}
```

Test (`linked-signal-demo.spec.ts`) showing the `previous` contract:

```ts
const list = signal(['a', 'b', 'c']);
const selected = linkedSignal<string[], string>({
  source: list,
  computation: (src, prev) => (prev && src.includes(prev.value) ? prev.value : src[0]),
});
selected.set('b');
list.set(['b', 'z']);
expect(selected()).toBe('b'); // kept
list.set(['q']);
expect(selected()).toBe('q'); // fell back
```

## Interview Q&A

**Q1. How is `linkedSignal` different from `computed`?**
`computed` is read-only and always equals its derivation. `linkedSignal` is writable: you can override
the value, and the derivation only takes over again when a source changes.

**Q2. Why not just use `effect()` to reset a signal?**
Effects run asynchronously, during change detection. For a moment the state is stale or inconsistent, the
write may cause another change detection pass, and you get ordering problems. `linkedSignal` is
synchronous and lazy, so reading it always gives a consistent value.

**Q3. What does `previous` contain, and when is it `undefined`?**
It is `{ source: previousSourceValue, value: previousLinkedValue }`, and it is `undefined` only on the
first computation. `value` includes manual `set()` calls.

**Q4. How do you stop a signal read inside the computation from triggering resets?**
Wrap the read in `untracked()`. The explicit `{ source, computation }` form makes the intent clearer, but in
20.3 signals read inside `computation` are still tracked (both run in the same reactive context).
Treat `source` as "what I mean to depend on" and keep `computation` free of other signal reads.

**Q5. Is `linkedSignal` safe for production in v20?**
Yes. It is `@publicApi 20.0`, so it is stable and covered by semver.
