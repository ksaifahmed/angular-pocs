# 05 - Standalone by default, the v20 style guide, HMR, host binding type checking

| Feature | Introduced | Status at v19 | Status at v20 |
|---|---|---|---|
| `standalone` defaults to `true` | 19.0 | stable | stable |
| `strictStandalone` compiler option | 19.0 | stable | stable (in the `public_options.d.ts` typings) |
| HMR for component styles (`ng serve`) | 19.0 | on by default | on by default |
| HMR for templates | 19.0 | opt-in with `NG_HMR_TEMPLATES=1` in 19.0, on by default from 19.1 (release notes) | on by default |
| New style guide + CLI naming (no `.component` / `Component` suffix) | 20.0 | n/a | default for new projects |
| `typeCheckHostBindings` compiler option | 20.0 | n/a | public option; `true` in new CLI projects |

POC: `features/standalone/*` (route `/standalone`). The whole app uses suffix-less file and class names.

## 1. Standalone is the default (v19)

### What it is

Since v19, `@Component`, `@Directive` and `@Pipe` are **standalone unless they say otherwise**. You no longer
write `standalone: true`. Classes that are *declared in an NgModule* must now say `standalone: false`.

```ts
@Component({
  selector: 'app-legacy-badge',
  standalone: false,          // required since v19 for NgModule declarations
  template: `<span>{{ text }}</span>`,
})
export class LegacyBadge { @Input() text = ''; }

@NgModule({ declarations: [LegacyBadge], exports: [LegacyBadge] })
export class LegacyBadgeModule {}
```

Standalone components can still import NgModules:

```ts
@Component({
  selector: 'app-standalone-demo',
  imports: [LegacyBadgeModule, Highlight],   // no standalone: true anywhere
  ...
})
export class StandaloneDemo {}
```

The POC test checks this at runtime:

```ts
expect(reflectComponentType(StandaloneDemo)!.isStandalone).toBeTrue();
expect(reflectComponentType(LegacyBadge)!.isStandalone).toBeFalse();
```

### Migration notes

- `ng update @angular/core@19` runs a migration that **removes `standalone: true`** and **adds `standalone: false`**
  to every class declared in an NgModule.
- If you skip the migration, an NgModule-declared component without `standalone: false` fails the build.
  The error says the component is standalone and cannot be declared in an NgModule.
- `strictStandalone: true` in `angularCompilerOptions` makes *any* non-standalone declaration a build error.
  Use it to block new NgModule code.

## 2. The v20 style guide and CLI naming

### What changed

The Angular style guide was rewritten for v20. The visible change is that the **CLI no longer adds type suffixes**
for components, directives, services and so on:

Output of the v20.3 CLI, captured in the container with `--dry-run`:

```
ng g component features/cli-sample   ->  cli-sample.ts, cli-sample.html, cli-sample.scss, cli-sample.spec.ts
ng g service   data/cli-sample       ->  cli-sample.ts            (class CliSample)
ng g directive data/cli-sample       ->  cli-sample.ts
ng g pipe      data/cli-sample       ->  cli-sample-pipe.ts       (pipes, guards, interceptors keep a dash-suffix)
ng g guard     data/cli-sample       ->  cli-sample-guard.ts
```

The scaffolded root component is `app.ts` with `export class App` (not `app.component.ts` / `AppComponent`).

Other style guide recommendations (followed in the POC):
- Prefer `inject()` over constructor injection.
- Prefer `host: {}` metadata over `@HostBinding` / `@HostListener`.
- Prefer `class` and `style` bindings over `ngClass` / `ngStyle`.
- Use `protected` for template-only members and `readonly` for signals, inputs and queries.
- Group files by feature, not by type.

### Migration notes

- Nothing breaks. Existing `*.component.ts` files keep working. According to the v20 update guide, `ng update`
  adds schematic defaults to `angular.json` so that **existing** projects keep generating the old suffixes.
  This POC was created fresh with v20, so that migration was not exercised here.
- To opt an old project into the new names, remove those `type`/`typeSeparator` schematic defaults from `angular.json`.

### Pitfalls

- Name clashes: `user.ts` (component) and `user.ts` (model) in the same folder. Use feature folders or
  descriptive names (`user-profile.ts`, `user.model.ts`).
- Mixed conventions in a team. Decide once and record it in `angular.json` schematics.

## 3. HMR for styles and templates (v19)

`ng serve` (the esbuild/Vite dev server) hot-replaces **component styles** (v19.0) and **templates**
(opt-in in 19.0, default from 19.1) **without a page reload and without losing component state**. Disable it
with `ng serve --no-hmr`. The installed 20.3 dev-server schema has a `hmr` boolean option. Its description says
"Defaults to the value of 'liveReload'".

The POC compose file has a `serve` service (`docker compose up serve`, port 4204). HMR inside Docker on Windows
also needs file polling (`--poll 2000`), because bind-mounted file events do not reach the container reliably.
HMR behaviour was **not** checked by hand in this POC (see VALIDATION.md).

## 4. Host binding type checking (v20)

`tsconfig.json` from the v20 CLI scaffold already contains:

```json
"angularCompilerOptions": {
  "typeCheckHostBindings": true,
  "strictTemplates": true
}
```

With it on, expressions in `host: { ... }` (and `@HostBinding` / `@HostListener`) are type-checked like templates:

```ts
@Directive({
  selector: '[appHighlight]',
  host: {
    '[class.highlighted]': 'appHighlight()',
    '[attr.aria-pressed]': 'appHighlight()',
    '(click)': 'onClick($event)',        // $event is typed; a typo like 'onClik($event)' fails the build
  },
})
export class Highlight {
  readonly appHighlight = input(false);
  clicks = 0;
  onClick(event: MouseEvent) { this.clicks++; }
}
```

## Interview Q&A

**Q1. In v19, what do you need to write to make a component standalone?**
Nothing. Standalone is the default. You write `standalone: false` only for classes declared in an NgModule.

**Q2. What does the v19 update migration do to an NgModule app?**
It removes redundant `standalone: true` flags and adds `standalone: false` to every component, directive and pipe declared in an NgModule.

**Q3. Why did the v20 CLI drop the `.component` suffix?**
The new style guide aims to reduce boilerplate. The file name and class name should describe what the
thing *is* (`UserProfile`), and the folder or feature gives the context. It is a convention change only.
Existing projects keep the old defaults after `ng update`.

**Q4. What does `typeCheckHostBindings` catch?**
Type errors and typos in host binding and host listener expressions, which were previously unchecked strings.
It is enabled in new v20 projects.

**Q5. How do you stop people adding new NgModules?**
Set `strictStandalone: true` in `angularCompilerOptions`. Any `standalone: false` declaration then fails the build.

**Q6. What does template HMR give you over live reload?**
The page does not reload, so component state, form input and scroll position survive a template or style edit.
Live reload restarts the whole app.
