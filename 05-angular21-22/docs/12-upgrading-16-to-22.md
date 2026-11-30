# 12: Upgrading an Angular 16 app to Angular 22

This is the upgrade path in practice, plus the code-level changes that matter between v16 and v22. The "after"
snippets come from this POC (Angular 22.3). The "before" snippets are v16 idioms of the kind used in
`../01-angular16-fundamentals`. Migration names marked **(verified)** appear in the installed 22.3
`@angular/core/schematics/migrations.json` or `collection.json`, or in `ng generate` output. The others come from the
release notes or articles of their version and are marked **(articles)**. I did not run a real 16→22 upgrade in this POC.

## 1. The `ng update` path (one major at a time)

`ng update` only supports one major version per hop. Each hop runs that version's migrations. Commit after every
hop and run build and tests before you move on.

| Hop | Node required (per release) | TypeScript | Notable automatic migrations / changes |
|---|---|---|---|
| 16 → 17 | ^18.13 / ^20.9 | 5.2–5.4 | New application builder (esbuild) opt-in; control flow `@if/@for` available (migration is opt-in) |
| 17 → 18 | ^18.19 / ^20.11 / ^22 | 5.4–5.5 | `HttpClientModule` → `provideHttpClient()` migration; experimental zoneless; `@angular/build` package |
| 18 → 19 | ^18.19 / ^20.11 / ^22 | 5.5–5.8 | **standalone becomes the default** (`standalone: false` added to NgModule-declared components); `@let`; resource (experimental) |
| 19 → 20 | ^20.19 / ^22.12 / ^24 | 5.8 | `*ngIf/*ngFor/*ngSwitch` **deprecated**; signal APIs stable (`effect`, `linkedSignal`, `toSignal`); zoneless dev-preview → stable in 20.2 |
| 20 → 21 | ^20.19 / ^22.12 / ^24 | 5.9 | **Zoneless default for new apps**, Vitest default runner for new apps, Signal Forms (experimental) |
| 21 → 22 | `^22.22.3 \|\| ^24.15.0 \|\| >=26` **(verified)** | `>=6.0 <6.1` **(verified)** | **OnPush default** + `change-detection-eager` migration, `strict-templates-default`, `http-xhr-backend`, `can-match-snapshot-required` **(verified)** |

The ranges for older versions come from the Angular version-compatibility table **(articles)**. Only the 22.x row
was checked in this POC.

```bash
# start: Angular 16.2, Node 18
npx ng update @angular/core@17 @angular/cli@17      # + @angular/material@17 / cdk if used
npx ng update @angular/core@18 @angular/cli@18
npx ng update @angular/core@19 @angular/cli@19
# switch Node to 22.x (>=22.12) or 24 before v20
npx ng update @angular/core@20 @angular/cli@20
npx ng update @angular/core@21 @angular/cli@21
# switch Node to >=22.22.3 or >=24.15 before v22. TypeScript 6 comes with the core update
npx ng update @angular/core@22 @angular/cli@22
```

Tips:
- Upgrade third-party libraries (NgRx, Material, PrimeNG and so on) in the same hop, to their matching major.
- `ng update` with no arguments lists what can be updated. `--force` hides peer-dependency problems, so avoid it.
- Re-run optional migrations with `ng update @angular/core --name <migration> --migrate-only`, or with
  `ng g @angular/core:<schematic>` for the generator-style ones listed below.

## 2. Code changes, before → after

### 2a. NgModule → standalone (default since v19)
```ts
// BEFORE (v16)
@NgModule({
  declarations: [AppComponent, UserListComponent],
  imports: [BrowserModule, HttpClientModule, AppRoutingModule],
  bootstrap: [AppComponent],
})
export class AppModule {}
platformBrowserDynamic().bootstrapModule(AppModule);
```
```ts
// AFTER (v22): app/src/main.ts + app/src/app/app.config.ts in this POC
bootstrapApplication(App, appConfig);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([mockBackendInterceptor])),
  ],
};
```
Run `ng g @angular/core:standalone` **(articles)**. It has three modes, run in order: convert declarations →
remove unnecessary NgModules → switch to standalone bootstrap. Since v19, `standalone: true` is implied, so
components still declared in an NgModule must say `standalone: false`. The v19 migration adds that for you.

### 2b. Structural directives → built-in control flow (`*ngIf` deprecated in v20)
```html
<!-- BEFORE -->
<li *ngFor="let u of users; trackBy: trackById">{{ u.name }}</li>
<p *ngIf="loading; else done">Loading…</p>
<ng-template #done>Done</ng-template>
```
```html
<!-- AFTER (v17+) -->
@for (u of users(); track u.id) { <li>{{ u.name }}</li> } @empty { <li>No users</li> }
@if (loading()) { <p>Loading…</p> } @else { Done }
```
Run `ng g @angular/core:control-flow` **(articles)**. `track` is mandatory in `@for`. `NgIf`/`NgFor` still exist in
`@angular/common` but are deprecated. Plan to remove them before they are deleted in a later major.

### 2c. Decorator inputs/outputs → signal inputs, `output()`, `model()`
```ts
// BEFORE
@Input({ required: true }) config!: Config;
@Output() saved = new EventEmitter<User>();
ngOnChanges(c: SimpleChanges) { if (c['config']) this.label = this.config.label.toUpperCase(); }
```
```ts
// AFTER: e.g. app/src/app/features/onpush/onpush-demo.ts
readonly config = input.required<Config>();
readonly saved = output<User>();
readonly label = computed(() => this.config().label.toUpperCase());
```
Migrations: `ng g @angular/core:signal-input-migration`, `output-migration`, `signal-queries-migration`, or
`ng g @angular/core:signals` for all three **(articles)**. Template reads change from `config` to `config()`.

### 2d. Constructor DI → `inject()` (required for `@Service`)
```ts
// BEFORE
@Injectable({ providedIn: 'root' })
export class GreetingService { constructor(private counter: CounterService) {} }
```
```ts
// AFTER (v22): app/src/app/features/service/services.ts
@Service()
export class GreetingService { private readonly counter = inject(CounterService); }
```
`ng g @angular/core:inject-migration` **(articles)**, then the opt-in `ng g @angular/core:service-migration`
**(verified in collection.json)**. A `@Service` class with constructor parameters fails with **NG2028**
(verified, see [07](07-service-decorator.md)).

### 2e. zone.js → zoneless
```jsonc
// BEFORE angular.json
"polyfills": ["zone.js"],          // test target: ["zone.js", "zone.js/testing"]
```
```ts
// AFTER: nothing in angular.json; on v20.2+ add explicitly (v21+ the default for new apps):
providers: [provideZonelessChangeDetection()]
```
An **upgraded** app keeps zone.js. Only `ng new` is zoneless by default; I believe the v21 migration adds
`provideZoneChangeDetection()` to existing apps **(articles)**. To finish the switch, remove the polyfill and the
package, replace `NgZone.onStable` with `afterNextRender`, and turn state that is mutated in callbacks into signals.
The checklist is in [01](01-zoneless.md).

### 2f. Default CD → OnPush default (v22)
```ts
// AFTER ng update to 22: the change-detection-eager migration (verified) keeps old behaviour
@Component({ selector: 'app-legacy', changeDetection: ChangeDetectionStrategy.Eager, template: '…' })
```
Remove `Eager` from one component at a time once it reads its state through signals or immutable inputs. The POC
test `onpush-demo.spec.ts` shows that in-place mutation stops refreshing a component without `Eager`. See
[06](06-onpush-default.md).

### 2g. Karma/Jasmine → Vitest
```jsonc
// BEFORE angular.json
"test": { "builder": "@angular-devkit/build-angular:karma", "options": { "karmaConfig": "karma.conf.js", "polyfills": ["zone.js", "zone.js/testing"] } }
```
```jsonc
// AFTER (this POC's angular.json)
"test": { "builder": "@angular/build:unit-test" }          // runner defaults to "vitest", jsdom in Node
```
```ts
// spec changes: jasmine → vitest
spyOn(svc, 'load').and.returnValue(of([]));   →   vi.spyOn(svc, 'load').mockReturnValue(of([]));
jasmine.createSpyObj('Svc', ['load'])         →   { load: vi.fn() }
fakeAsync(() => { …; tick(300); })            →   vi.useFakeTimers(); …; await vi.advanceTimersByTimeAsync(300);
fixture.detectChanges()                       →   await fixture.whenStable()   (zoneless)
```
The articles name the `refactor-jasmine-vitest` schematic; I did not run it here. An upgraded app keeps Karma until
you change the builder, because Karma is still a valid `runner`. Details are in [03](03-vitest.md).

### 2h. HttpClient
```ts
// BEFORE
imports: [HttpClientModule]           // + HTTP_INTERCEPTORS class providers
// AFTER
provideHttpClient(withInterceptors([mockBackendInterceptor]))   // functional interceptor; fetch is the default in v22
```
In v22, `withFetch()` is deprecated because fetch is the default, and the `http-xhr-backend` migration **(verified)**
adds `withXhr()` where the app relied on XHR, for example for upload progress events.

## 3. Upgrade checklist (order that minimises pain)

1. Get to 16.2 with green tests. Remove deprecated APIs that the v16 compiler warns about.
2. Hop 17 → 18 → 19. Run the standalone migration and the control-flow migration while you are on 19, because
   both are fully automatic there.
3. Hop to 20, switching Node to 22 first. Fix `*ngIf` deprecation warnings (the control-flow migration again).
   Run `inject-migration` and the signal input/output migrations.
4. Hop to 21. Optionally switch tests to Vitest. Plan the zoneless switch, but don't combine it with the hop.
5. Hop to 22: Node ≥ 22.22.3/24.15, TypeScript 6.0. Accept the `Eager` migration. Then remove `Eager` and
   adopt `@Service`, `injectAsync` and the other new APIs gradually.
6. Last: remove zone.js once the app is signal-driven, and verify with `ng test` (which runs with no zone) and a
   manual smoke test.

## Pitfalls
- **Skipping majors.** `ng update @angular/core@22` from 16 refuses to run or misses migrations. Hop one major at a time.
- **Node and TypeScript drift.** v22 needs Node ≥ 22.22.3 (22.12 is too old: this machine's default Node 22.12
  doesn't satisfy `^22.22.3`) and TypeScript 6.0.x exactly (`<6.1`). In this POC, a portable Node 24.22.3 had to be used.
- **Behaviour changes that compile cleanly**: OnPush default (handled by the Eager migration),
  `paramsInheritanceStrategy: 'always'` (router), fetch instead of XHR (upload progress), and
  `strictTemplates` default (new template type errors, so `strict-templates-default` sets `false` where it was unset).
- **Zoneless is not applied to upgraded apps.** You have to opt in, and `fakeAsync` tests break once zone.js is gone.
- **Library peer ranges.** A single library still on an older Angular major can block the hop. Check
  `npm ls @angular/core` after each hop.
- **Big-bang refactors.** Run each schematic as its own commit so reviews and bisects stay feasible.

## Interview Q&A
**Q1. How would you upgrade a large Angular 16 app to 22?**
A. One major at a time with `ng update @angular/core@N @angular/cli@N`, updating third-party libraries in the same
hop and keeping CI green between hops. Upgrade Node before v20 and before v22, and run the optional migrations
(standalone, control flow, inject, signal inputs) in between. Leave zoneless and the removal of `Eager` until after
the hops.

**Q2. What changes behaviour without a compile error in v22, and how does `ng update` protect you?**
A. OnPush becoming the default. The `change-detection-eager` migration adds `ChangeDetectionStrategy.Eager` to
every component that had no strategy, so runtime behaviour is unchanged until you remove it.

**Q3. Does upgrading to v21 make my app zoneless?**
A. No. Zoneless is the default for new apps. An upgraded app keeps zone.js, and you opt in with
`provideZonelessChangeDetection()` after removing the polyfill and fixing mutation-in-callback code.

**Q4. How do you move from NgModules to standalone?**
A. Run `ng g @angular/core:standalone` in three passes: convert declarations, prune modules, switch to
`bootstrapApplication`. Then replace module imports with `provide*()` functions (`provideRouter`,
`provideHttpClient`). Since v19, components are standalone by default, and module-declared ones carry
`standalone: false`.

**Q5. What's needed to move tests from Karma/Jasmine to Vitest?**
A. Switch the `test` builder to `@angular/build:unit-test`, delete `karma.conf.js`, `test.ts` and the zone testing
polyfills, add `vitest` and `jsdom`, and set `types: ["vitest/globals"]`. Then convert the Jasmine APIs: `spyOn` →
`vi.spyOn`, `createSpyObj` → `vi.fn()` objects, `fakeAsync` → fake timers or `whenStable`.

**Q6. Why must `@Input()` reads change when moving to signal inputs?**
A. `input()` returns an `InputSignal`, so you read it as `config()`. Derived values move from `ngOnChanges` to
`computed()`, and OnPush and zoneless then track the reads automatically.

## POC code references
- Standalone bootstrap and functional providers: `app/src/main.ts`, `app/src/app/app.config.ts`
- Built-in control flow everywhere: e.g. `app/src/app/features/template-syntax/template-syntax-demo.html`
- Signal inputs: `app/src/app/features/onpush/onpush-demo.ts`, `app/src/app/features/router/router-demo.ts` (`UserDetail.id`)
- `inject()` + `@Service`: `app/src/app/features/service/services.ts`
- Eager vs implicit OnPush: `app/src/app/features/onpush/onpush-demo.spec.ts`
- Vitest builder: `app/angular.json` (`test` target)
