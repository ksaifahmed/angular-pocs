# 04: Angular Aria (`@angular/aria`): developer preview in v21, stable in v22

## What it is
A package of **headless, accessible directives**. They implement the WAI-ARIA patterns: roles, `aria-*` states,
keyboard interaction, focus management (roving tabindex or `aria-activedescendant`) and typeahead. They ship
**no styles and no DOM**. You write the markup and CSS and the directives add the behaviour.

Entry points in 22.3.0 (from `@angular/aria/package.json` exports, each with a `/testing` harness entry):
`accordion`, `combobox`, `grid`, `listbox`, `menu`, `tabs`, `toolbar`, `tree`.

| Pattern | Directives (selector) |
|---|---|
| Tabs | `Tabs [ngTabs]`, `TabList [ngTabList]`, `Tab [ngTab]`, `TabPanel [ngTabPanel]`, `TabContent ng-template[ngTabContent]` |
| Listbox | `Listbox [ngListbox]`, `Option [ngOption]` |
| Menu | `MenuBar [ngMenuBar]`, `Menu [ngMenu]`, `MenuItem [ngMenuItem]`, `MenuTrigger [ngMenuTrigger]`, `MenuContent ng-template[ngMenuContent]` |

Key inputs (verified in the d.ts): `TabList`: `orientation`, `wrap`, `softDisabled`, `focusMode` (`'roving'` default |
`'activedescendant'`), `selectionMode` (`'follow'` default | `'explicit'`), `[(selectedTab)]`. `Listbox`: `multi`,
`orientation`, `focusMode`, `selectionMode`, `typeaheadDelay`, `readonly`, `disabled`, `[(value)]` (**always an
array**). `Option`: `value` (required), `label`, `disabled`.

## What it replaces
- Hand-written ARIA plus keyboard handling, which is error-prone.
- CDK a11y building blocks (`ListKeyManager`, `FocusKeyManager`) assembled by hand.
- Styled libraries (Angular Material) when you need full design control. Aria provides the behaviour without the look.

## When and why
- Design systems with custom visuals that still need correct accessibility.
- Accessible composite widgets (tabs, menus, comboboxes, trees, grids) without reinventing keyboard handling.
- The directives are signal-based (signal inputs and models), so they work well with zoneless and OnPush.

## Migration notes
- v21 (developer preview) → v22 (stable). In 22.3 the typings carry no `@experimental`/`@developerPreview` tags.
- Install it with `npm i @angular/aria @angular/cdk` (the CLI scaffold doesn't include it). The POC uses 22.3.0 of both.
- Coming from CDK/Material tabs, you write your own markup with `ngTab*` attributes instead of `<mat-tab-group>`.

## Pitfalls
- Hidden tab panels get the `inert` attribute but are **not hidden visually**. You must add CSS such as
  `[ngTabPanel][inert] { display: none; }`.
- `ngTabContent` content is lazy (deferred) and only renders once its panel has been visible.
- The listbox `value` model is `V[]` even in single-select mode.
- `selectionMode: 'follow'` (the default) selects on focus. Use `'explicit'` if selection should need Enter/Space.
- jsdom tests: dispatch `keydown` with `bubbles: true`. The directives listen on the container host
  (`(keydown)` on `ngTabList`/`ngListbox`).

## Interview Q&A
**Q1. What does "headless" mean here?**
A. The directives give you behaviour and semantics (roles, ARIA state, keyboard and focus handling). They ship no
template or styles, so markup and design stay under your control.

**Q2. How does a tab know which panel it controls?**
A. Through matching `value`s on `ngTab` and `ngTabPanel`. The directives generate ids and set `aria-controls` on the
tab and `aria-labelledby` on the panel.

**Q3. What is the difference between roving tabindex and activedescendant focus?**
A. With roving tabindex, the active item has `tabindex=0`, the others `-1`, and DOM focus moves. With
activedescendant, focus stays on the container and `aria-activedescendant` points at the active item.

**Q4. How do Aria and Angular Material relate?**
A. Aria provides unstyled behaviour primitives. Material provides styled components. You can build your own design
system on Aria directly. `@angular/cdk` is a peer dependency: Aria uses `@angular/cdk/bidi`, as seen in the typings.

**Q5. How do you test them?**
A. Check roles and `aria-*` attributes, dispatch keyboard events and assert on the selection model and
`aria-selected`/`tabindex`. Each entry point also ships component harnesses under `@angular/aria/<x>/testing`.

## POC code (`app/src/app/features/aria/`)

```html
<div ngTabs>
  <ul ngTabList [(selectedTab)]="selectedTab" aria-label="Release notes">
    <li ngTab value="overview">Overview</li>
    <li ngTab value="v21">v21</li>
    <li ngTab value="v22">v22</li>
  </ul>
  <div ngTabPanel value="overview">
    <ng-template ngTabContent><p>Headless directives: you own markup and styles.</p></ng-template>
  </div>
  …
</div>

<ul ngListbox [(value)]="selectedFruits" [multi]="true" aria-label="Fruits">
  @for (fruit of fruits; track fruit) {
    <li ngOption [value]="fruit" [label]="fruit">{{ fruit }}</li>
  }
</ul>
```

```ts
it('ArrowRight / End / Home move focus and (selectionMode=follow) selection', async () => {
  const fixture = await render();
  const tabs = qq(fixture, '[ngTab]');
  tabs[0].focus();
  key(tabs[0], 'ArrowRight');
  await fixture.whenStable();
  expect(fixture.componentInstance.selectedTab()).toBe('v21');
  expect(tabs[1].getAttribute('aria-selected')).toBe('true');
  expect(tabs[1].getAttribute('tabindex')).toBe('0');
  …
});
```

The 6 tests in `aria-demo.spec.ts` cover: roles, `aria-orientation`, `aria-controls`/`aria-labelledby` linkage,
`aria-selected` and roving `tabindex`, `inert` on hidden panels, lazy panel content, ArrowRight/End/Home, two-way
`selectedTab`, listbox `aria-multiselectable`/`aria-selected`, ArrowDown plus Space selection.

The menu directives (`ngMenu*`) were verified in the typings but **are not demoed** in the POC.
