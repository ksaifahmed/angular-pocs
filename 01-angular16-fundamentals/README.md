# 01 - Angular 16 Fundamentals (interview prep)

A working Angular 16.2 standalone app plus topic-by-topic interview notes. Each doc starts with the concept,
when to use it and the trade-offs, then pitfalls, interview Q&A, and finally code copied from the POC with
file paths.

## What's inside
```
01-angular16-fundamentals/
  PLAN.md          scope, layout, test plan
  VALIDATION.md    exact commands, versions, test/build results
  docs/            interview notes (see index below)
  docker/          Dockerfile (node:18-bookworm + chromium) used for build/test
  app/             Angular CLI 16 project
    src/app/
      fundamentals/       components, binding, @Input(required)/@Output, shared service,
                          lifecycle log, DestroyRef, NgModule feature (legacy-module/)
      signals/            signal, computed, effect, toSignal/toObservable
      change-detection/   Default vs OnPush: mutate vs replace, markForCheck, async pipe, signals
      forms/              template-driven vs typed reactive, sync/async/cross-field validators
      rxjs/               switch/merge/concat/exhaustMap, type-ahead, leaks, shareReplay
```

## Doc index
| # | Doc | Route |
|---|---|---|
| 1 | [Components, binding, communication, lifecycle, standalone vs NgModule, DestroyRef](docs/01-components-and-communication.md) | `/fundamentals` |
| 2 | [Signals (developer preview)](docs/02-signals.md) | `/signals` |
| 3 | [Change detection: Default vs OnPush](docs/03-change-detection.md) | `/change-detection` |
| 4 | [Forms: template-driven, typed reactive, validators](docs/04-forms.md) | `/forms` |
| 5 | [RxJS essentials](docs/05-rxjs.md) | `/rxjs` |

## How to run
Angular 16 officially supports Node 16.14+/18.10+ (not Node 20+). See VALIDATION.md for what was used here.

### With a supported Node (18.x) installed locally
```bash
cd app
npm ci
npm start                       # http://localhost:4200
npx ng build                    # production build -> app/dist/app
CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe" npx ng test --watch=false --browsers=ChromeHeadless
```

### With Docker (what was used for validation)
From Git Bash, in this folder:
```bash
docker build -t ng16poc-chromium docker
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/app:/app" -v ng16poc_node_modules:/app/node_modules \
  ng16poc-chromium sh -c "npm ci && npx ng build && npx ng test --watch=false --browsers=ChromeHeadlessNoSandbox"
# dev server on http://localhost:4201
MSYS_NO_PATHCONV=1 docker run --rm -p 4201:4200 -v "$(pwd -W)/app:/app" -v ng16poc_node_modules:/app/node_modules \
  ng16poc-chromium npx ng serve --host 0.0.0.0 --poll 2000
```
`ChromeHeadlessNoSandbox` is defined in `app/karma.conf.js` (needed when Chromium runs as root in a container).
