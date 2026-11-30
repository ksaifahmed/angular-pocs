# 02 - Deferrable views: `@defer`

| | |
|---|---|
| Introduced | Angular **17.0** |
| Status | developer preview in 17, **stable in 18.0** |
| Replaces | hand-written lazy loading: `import()` + `ViewContainerRef.createComponent()`, `*ngComponentOutlet` with lazy types, IntersectionObserver boilerplate |
| Testing API | `TestBed.configureTestingModule({ deferBlockBehavior })`, `fixture.getDeferBlocks()`, `DeferBlockFixture.render(DeferBlockState.X)` (`@angular/core/testing`) |
| POC | route `/defer` - `app/src/app/features/defer/` |

## What it is

A template block that **lazy-loads its dependencies** (standalone components, directives, pipes) and renders its
content only when a **trigger** fires. The compiler code-splits everything used *only* inside the block into a
separate chunk automatically.

```html
@defer (on viewport; prefetch on idle) {
  <app-heavy-chart />            <!-- main content: loaded lazily -->
} @placeholder (minimum 500ms) {
  <div>shown before the trigger fires</div>
} @loading (after 100ms; minimum 1s) {
  <div>shown while the chunk downloads</div>
} @error {
  <p>chunk failed to load</p>
}
```

### Triggers (`on ...`) and conditions (`when ...`)

| Trigger | Fires when |
|---|---|
| `on idle` | browser is idle (`requestIdleCallback`). **Default** when no trigger is given |
| `on viewport` / `on viewport(ref)` | the placeholder (or the referenced element) enters the viewport (IntersectionObserver) |
| `on interaction` / `on interaction(ref)` | click or keydown on the placeholder / referenced element |
| `on hover` / `on hover(ref)` | mouseenter/focusin on the placeholder / referenced element |
| `on immediate` | right after the non-deferred content finishes rendering |
| `on timer(2s)` / `timer(500ms)` | after the delay |
| `when expr` | `expr` becomes truthy (**one-way**: once loaded it never reverts) |

Multiple triggers are OR-ed: `@defer (on viewport; on timer(5s))`.
`prefetch on <trigger>` / `prefetch when <expr>` downloads the chunk earlier than it is *rendered*.

### Sub-blocks

| Block | Purpose | Parameters |
|---|---|---|
| `@placeholder` | shown initially | `minimum <time>` - avoid flicker |
| `@loading` | shown while loading | `after <time>` (only show if loading takes longer), `minimum <time>` |
| `@error` | chunk failed to load | - |

Dependencies inside `@placeholder`/`@loading`/`@error` are loaded **eagerly**.

## Why / when to use

- Below-the-fold or rarely-used heavy UI (charts, editors, maps, comment sections).
- Improves initial bundle size and LCP / TTI without routing changes.
- Hydration-aware with SSR (17: placeholders render on the server; incremental hydration came later in v19).

Not useful for: content needed for the first paint, or dependencies that are also imported eagerly elsewhere
(then there's nothing to split - the block still works, but just defers *rendering*).

## Code from the POC

`defer-demo.component.html` (excerpt):

```html
@defer (on interaction; prefetch on hover) {
  <app-heavy-chart label="interaction" />
} @placeholder {
  <div class="placeholder">Click me to load the chart</div>
} @loading (after 100ms; minimum 500ms) {
  <div class="loading">Loading...</div>
} @error {
  <p class="error">Failed to load the chart chunk.</p>
}

@defer (on idle) { <app-heavy-chart label="idle" /> }
@placeholder (minimum 300ms) { <div class="placeholder">Waiting for the browser to be idle...</div> }

@defer (on timer(2s)) { <app-heavy-chart label="timer" /> }
@placeholder { <div class="placeholder">Appears after 2 seconds</div> }

<button #loadBtn>Interaction trigger (template ref)</button>
<button (click)="showChart.set(true)">Set when-condition</button>
@defer (when showChart(); on interaction(loadBtn)) {
  <app-heavy-chart label="when / interaction(ref)" />
} @placeholder { <div class="placeholder">Either button loads it</div> }

@defer (on viewport; prefetch on idle) {
  <app-heavy-chart label="viewport" />
} @placeholder {
  <div class="placeholder">I will be replaced when scrolled into view</div>
}
```

`HeavyChartComponent` is only referenced inside `@defer` blocks, so `ng build` emits it as its own lazy chunk -
verified in the container build output:

```
Lazy chunk files    | Names                   |  Raw size
chunk-RDJNZB5W.js   | heavy-chart-component   | 812 bytes
```

### Testing - `defer-demo.component.spec.ts`

```ts
TestBed.configureTestingModule({
  imports: [DeferDemoComponent],
  deferBlockBehavior: DeferBlockBehavior.Manual,   // triggers never fire on their own
});
const fixture = TestBed.createComponent(DeferDemoComponent);
fixture.detectChanges();

const [interactionBlock] = await fixture.getDeferBlocks();   // 5 blocks in this template
await interactionBlock.render(DeferBlockState.Loading);
expect(el.querySelector('#interaction .loading')).not.toBeNull();
await interactionBlock.render(DeferBlockState.Complete);
expect(el.querySelector('#interaction app-heavy-chart')).not.toBeNull();
await interactionBlock.render(DeferBlockState.Error);         // @error block
```

- `DeferBlockBehavior.Manual` - you drive states with `render(DeferBlockState.Placeholder | Loading | Complete | Error)`.
- `DeferBlockBehavior.Playthrough` - **the default in 18** - triggers behave like at runtime. The POC also has a
  Playthrough test: set the `when` condition, `await fixture.whenStable()`, and the real lazy chunk is loaded and rendered.
- `DeferBlockFixture.getDeferBlocks()` returns nested blocks.

## Migration notes

- No automatic migration. Typical refactor: replace a `loadComponent`-style manual lazy load or `*ngIf` +
  dynamic import with `@defer (when condition)`.
- Deferred dependencies **must be standalone** and must not be referenced elsewhere in the same file (other than the
  `imports` array), e.g. no `@ViewChild(HeavyChartComponent)` - otherwise they are loaded eagerly.
- 17 -> 18: syntax unchanged; just no longer developer preview.

## Pitfalls

- `on viewport`/`on interaction`/`on hover` without a ref need a `@placeholder` with **exactly one root element** to attach to.
- `when` is one-way: setting the condition back to `false` does not unload the content.
- `@loading` without `after` can flash for fast networks; use `after 100ms; minimum 500ms`.
- Nested `@defer` blocks with the same trigger cause cascading loads (waterfall) - avoid triggering many on the same event.
- SSR (v17/18): the server renders the `@placeholder`, never the main content; triggers run on the client after hydration.
- Unit tests: in Playthrough mode async loading means you need `await fixture.whenStable()`; prefer Manual for state assertions.

## Interview Q&A

**Q1. How is `@defer` different from lazy-loaded routes?**
Routes split by URL; `@defer` splits by *template region* and *trigger* within a page, with built-in placeholder/loading/error states.

**Q2. What is the default trigger?**
`on idle`.

**Q3. What's the difference between `prefetch` and the trigger?**
The trigger decides when to *render*; `prefetch on/when` decides when to *download* the chunk earlier, so rendering is instant.

**Q4. Why might a deferred component still end up in the main bundle?**
It's not standalone, or it's referenced eagerly elsewhere (another template, a `@ViewChild` type query, a direct import used in code).

**Q5. How do you unit-test each state?**
`deferBlockBehavior: DeferBlockBehavior.Manual`, then `const [b] = await fixture.getDeferBlocks(); await b.render(DeferBlockState.Loading)` etc.

**Q6. What do `after` and `minimum` do on `@loading`?**
`after`: only show loading if it takes longer than X; `minimum`: once shown, keep it for at least Y to avoid flicker.
