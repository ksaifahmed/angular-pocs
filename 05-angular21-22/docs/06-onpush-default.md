# 06: OnPush is the default change detection strategy (v22)

## What it is
From v22, a component that **does not set `changeDetection`** is compiled as **OnPush**. The enum, verified in
`core/types/_debug_node-chunk.d.ts`:

```ts
declare enum ChangeDetectionStrategy {
  /** … NOTE: OnPush is enabled by default. */
  OnPush = 0,
  /** checked eagerly whenever CD traversal reaches it (the old "Default") */
  Eager = 1,
  /** @deprecated Use `Eager` instead. */
  Default = 1,
}
```

An OnPush component is refreshed during a CD pass only when it is **dirty**. A component becomes dirty when:
- an `@Input`/`input()` receives a **new reference** (checked with `Object.is`)
- a template or host event listener in it fires
- a signal it reads in its template changes
- `markForCheck()` is called (also by the `async` pipe)
- `ComponentRef.setInput()` is called

## What it replaces
The old default (now called `Eager`) checked every component on every CD pass. Most teams already put
`changeDetection: ChangeDetectionStrategy.OnPush` on every component, and lint rules enforced it. v22 makes that
the default.

## When and why
- Signals and zoneless already make OnPush the natural model. Making it the default removes boilerplate and avoids
  unnecessary checks.
- Use `ChangeDetectionStrategy.Eager` only for legacy components that depend on in-place mutation or values
  changed outside Angular.

## Migration notes
- `ng update @angular/core` runs the **`change-detection-eager`** migration (`migrations.json` entry, version
  22.0.0: *"Adds `ChangeDetectionStrategy.Eager` to all components"*). Components with no explicit strategy get
  `Eager`, which preserves pre-v22 behaviour. Per the articles, it also rewrites `Default` to `Eager`. Then remove
  `Eager` from components one at a time as you convert them to signals.
- `ChangeDetectionStrategy.Default` still compiles but is deprecated (it equals `Eager`, which the POC test asserts).
- New components generated with `ng g c` in 22.3 have **no** `changeDetection` line (verified), so they are OnPush.

## Pitfalls
- **Mutating an input object in place** (e.g. `this.config.label = 'x'`) does not refresh an OnPush child, because
  the reference didn't change. This is tested: the parent and the Eager child show `v2`, the default child still
  shows `v1`.
- A plain field changed in `setTimeout` or a subscription is not rendered until something else marks the view
  dirty. In the POC, a signal changed in the same callback "carries" the plain field along. Don't rely on that.
- `ChangeDetectorRef.detectChanges()` in a child still works, but treat it as a code smell.
- Third-party components that were written for the old default and haven't been updated may stop refreshing.
  Wrap them or set `Eager` on them.
- In tests, `fixture.detectChanges()` checks the root. OnPush children that are not dirty are still skipped.

## Interview Q&A
**Q1. In v22, what strategy does `@Component({ selector: 'x', template: '' })` use?**
A. OnPush. You opt out with `changeDetection: ChangeDetectionStrategy.Eager`.

**Q2. What happened to `ChangeDetectionStrategy.Default`?**
A. It was renamed to `Eager`. `Default` remains as a deprecated alias with the same numeric value (1).

**Q3. How do upgrades preserve behaviour?**
A. The `change-detection-eager` migration adds `Eager` to every component that didn't specify a strategy, so the
upgrade doesn't change runtime behaviour.

**Q4. What makes an OnPush component re-render?**
A. A new input reference, its own template or host events, signals it reads, `markForCheck` (including the async
pipe), and `setInput`.

**Q5. Why is OnPush plus signals plus zoneless a good fit?**
A. Signals mark exactly the views that read them as dirty, zoneless schedules CD only when something notifies it,
and OnPush skips everything else. The result is local, targeted updates.

## POC code (`app/src/app/features/onpush/`)

```ts
/** No `changeDetection` => OnPush in v22 */
@Component({ selector: 'app-default-child', template: `… {{ config().label }}` })
export class DefaultChild { readonly config = input.required<Config>(); }

@Component({ selector: 'app-eager-child', changeDetection: ChangeDetectionStrategy.Eager, template: `…` })
export class EagerChild { readonly config = input.required<Config>(); }

// parent (Eager) mutates the SAME object passed to both children
mutateInPlace() {
  this.config.label = `v${++this.version}`;
  this.renders.update((r) => r + 1);
}
```

```ts
it('a component without `changeDetection` compiles to OnPush; Eager opts out', () => {
  expect((DefaultChild as unknown as CmpDef).ɵcmp.onPush).toBe(true);
  expect((EagerChild as unknown as CmpDef).ɵcmp.onPush).toBe(false);
});

it('in-place mutation: implicit-OnPush child is NOT refreshed, Eager child is', async () => {
  …
  q(fixture, '#mutate').click();
  await fixture.whenStable();
  expect(text(fixture, '.eager-child b')).toBe('v2');
  expect(text(fixture, '.default-child b')).toBe('v1');
});
```

There are 7 tests: the compiled `ɵcmp.onPush` flag, `Default === Eager`, in-place mutation, setTimeout plain field vs
signal, a plain field changed only outside events (never rendered), template events marking for check, and signals
refreshing OnPush views.
