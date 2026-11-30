# PLAN — 01 Angular 16 Fundamentals (interview prep POC)

## Scope
One Angular 16.2.x standalone app (`app/`) with one route per topic, plus five topic docs in `docs/`
(explanation -> when/why -> pitfalls -> interview Q&A -> code taken from the POC).

Topics:
1. Fundamentals: components, templates, binding, @Input (incl. `required: true`), @Output, shared service,
   lifecycle hooks log (ngOnChanges/ngOnInit/ngOnDestroy), standalone vs NgModule (small NgModule feature),
   DestroyRef / takeUntilDestroyed.
2. Signals (dev preview in 16): signal, computed, effect, toSignal / toObservable.
3. Change detection: Default vs OnPush (mutate vs replace input, markForCheck, async pipe, signals + OnPush).
4. Forms: template-driven vs reactive, typed reactive forms (FormGroup<...>, nonNullable), custom sync validator,
   async validator (fake "username taken" service with delay), cross-field validator (password match).
5. RxJS: switchMap / mergeMap / concatMap / exhaustMap comparison, debounceTime + distinctUntilChanged search,
   leak avoidance (takeUntilDestroyed, async pipe), shareReplay.

No backend: fake services built with `of(...).pipe(delay(...))`.

## Folder layout
```
01-angular16-fundamentals/
  PLAN.md  README.md  VALIDATION.md
  docs/
    01-components-and-communication.md
    02-signals.md
    03-change-detection.md
    04-forms.md
    05-rxjs.md
  app/                         (Angular CLI 16 project)
    src/app/
      app.component.ts         shell + nav + <router-outlet>
      app.routes.ts            lazy loadComponent / loadChildren routes
      fundamentals/            topic 1 (standalone parent/child, lifecycle log, counter service,
                               legacy-module/ NgModule feature, destroy-ref demo)
      signals/                 topic 2
      change-detection/        topic 3
      forms/                   topic 4 (validators.ts, username.service.ts, template + reactive components)
      rxjs/                    topic 5 (flattening demo, search, shareReplay service)
```

## Routes
| Path | Component |
|------|-----------|
| `/fundamentals` | FundamentalsPageComponent (+ NgModule-based `LegacyGreetingModule` component embedded) |
| `/signals` | SignalsPageComponent |
| `/change-detection` | ChangeDetectionPageComponent |
| `/forms` | FormsPageComponent (template-driven + reactive) |
| `/rxjs` | RxjsPageComponent |
| `''` -> redirect `/fundamentals` |

## Test plan (Jasmine/Karma, ChromeHeadless)
| Spec | Behavior |
|------|----------|
| app.component.spec | shell renders nav with 5 links |
| fundamentals/child-card.component.spec | required input renders; @Output emits; |
| fundamentals/lifecycle-logger.component.spec | ngOnChanges/ngOnInit/ngOnDestroy logged in order |
| fundamentals/counter.service.spec + page spec | shared service state between siblings; parent<->child via Input/Output |
| fundamentals/destroy-ref-demo.spec | interval subscription stops after destroy (takeUntilDestroyed) |
| fundamentals/legacy module spec | NgModule-declared component renders when module imported |
| signals/*.spec | signal set/update, computed recompute, effect runs after flush, toSignal/toObservable |
| change-detection/*.spec | OnPush child not updated on mutation, updated on new reference, markForCheck, async pipe, signal |
| forms/validators.spec | sync validator, cross-field validator unit tests |
| forms/username.service + async validator spec | fakeAsync + tick for "taken" vs available |
| forms/reactive + template form specs | typed form value, nonNullable reset, validity in UI |
| rxjs/flattening.spec | fakeAsync: ordering/cancellation per operator |
| rxjs/search.spec | debounce + distinct reduces calls |
| rxjs/share-replay.spec | source subscribed once for many subscribers |

## Build/run
- Try local Node 22.12 with `npx @angular/cli@16`. If CLI or tests misbehave, fall back to Docker `node:18-bookworm` + chromium.
- `npm start` (ng serve), `npx ng build` (production), `npx ng test --watch=false --browsers=ChromeHeadless` with
  `CHROME_BIN=C:/Program Files/Google/Chrome/Application/chrome.exe`.
- Optional smoke serve on port 4201, then stop.
