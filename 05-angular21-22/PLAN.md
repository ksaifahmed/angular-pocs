# PLAN — Angular 21 & 22 "what's new" POC

## Scope
Interview-prep material for Angular 21 and 22 features, backed by ONE Angular 22 app
(latest 22.x on npm at time of writing: **22.3.0**, requires TypeScript `>=6.0 <6.1`,
Node `^22.22.3 || ^24.15.0 || >=26`). Every documented API is verified against the
installed packages' `.d.ts` files / CLI output before it is documented. Anything that
can't be verified is listed in `VALIDATION.md`.

## Folder layout
```
05-angular21-22/
  PLAN.md            this file
  README.md          how to build/test/run, doc index
  VALIDATION.md      commands, versions, test counts, claimed-vs-found table
  Dockerfile         reproduces npm ci + ng build + ng test
  docker-compose.yml optional dev server on :4205
  docs/              topic-wise interview notes
  app/               Angular 22 app scaffolded INSIDE the container with @angular/cli@22
```

## Docs list (docs/)
- 00-overview.md — table of v21 & v22 changes, stability, "verified in POC"
- 01-zoneless.md — zoneless by default (v21), whenStable testing
- 02-signal-forms.md — `@angular/forms/signals`
- 03-vitest.md — Vitest default runner (v21)
- 04-aria.md — `@angular/aria`
- 05-resources.md — resource / rxResource / httpResource
- 06-onpush-default.md — OnPush default (v22) + migration
- 07-service-decorator.md — `@Service()` (if it exists)
- 08-router.md — RouterLink `browserUrl`, `isActive`
- 09-template-syntax.md — template syntax additions (only verified ones)
- 10-misc-v22.md — debounced signals, injectAsync, hydration, security, MCP, TS version (doc-level items)
- 11-migration-16-to-22.md — upgrading an Angular 16 app to 22

## POC routes (one per feature group)
| Route | Feature group |
|---|---|
| /signal-forms | Registration form: schema validation, cross-field, async validation, submit |
| /aria | Accessible tabs / listbox / menu from @angular/aria |
| /resources | httpResource / resource / rxResource with a mock backend interceptor |
| /onpush | OnPush-default demo: what does/doesn't re-render |
| /service | `@Service()` decorator demo |
| /router | `browserUrl` input, `isActive()` function |
| /template | template syntax additions |
| /misc | debounced signal / injectAsync etc. if they exist |

## Test plan (spec → feature)
| Spec | Feature |
|---|---|
| signal-forms.spec.ts | validity, error messages, cross-field, async validation, submission |
| aria.spec.ts | keyboard interaction (arrow keys), ARIA roles/attributes |
| resources.spec.ts | httpResource loading/resolved/error via HttpTestingController |
| onpush.spec.ts | default CD strategy is OnPush; plain field mutation doesn't re-render, signals do |
| service.spec.ts | `@Service()` class is injectable from root without providers |
| router.spec.ts | browserUrl renders/navigates; isActive signal |
| template.spec.ts | verified template syntax additions render correctly |
| app.spec.ts | zoneless shell renders, updates via `await fixture.whenStable()` |

## Docker approach
- Base image `node:24-bookworm` (satisfies Angular 22 Node range).
- Scaffold inside a throwaway container with the source folder bind-mounted and
  node_modules in a named volume (`ng22-node-modules`).
- Committed `Dockerfile` does `npm ci`, `ng build`, `ng test --watch=false`; if the default
  runner needs a real browser, Chromium/Playwright is installed in the image.

## Status / updates after verification
(filled in after verification — see bottom section)
