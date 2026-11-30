# 03: Vitest is the default test runner (v21)

## What it is
`ng new` (CLI 21+, verified with 22.3) generates:

```jsonc
// angular.json
"test": { "builder": "@angular/build:unit-test" }      // no options → runner: "vitest"
```
```jsonc
// package.json devDependencies (generated)
"vitest": "^5.0.0",   // 5.1.2 installed
"jsdom": "^31.0.0"    // DOM emulation, so no browser is needed
```
```jsonc
// tsconfig.spec.json
"types": ["vitest/globals"]   // describe/it/expect/vi as globals
```

The `@angular/build:unit-test` builder compiles specs with the application builder (esbuild, AOT) and hands the
output to Vitest. With no `browsers` option, tests run in Node with **jsdom**. Options verified in the builder's
`schema.json` include: `runner` (`"vitest"` default, `"karma"` still available), `browsers` (real browsers via
Vitest browser mode with Playwright/WebdriverIO), `runnerConfig` (path to your own `vitest.config.ts`), `include`,
`exclude`, `filter`, `watch`, `ui`, `coverage*`, `reporters`, `outputFile`, `providersFile`, `setupFiles`,
`polyfills`, `isolate`, `quiet`, `listTests`.

## What it replaces
Karma + Jasmine + a real Chrome (`karma.conf.js`, `test.ts`, `jasmine-core`, `karma-*` plugins). Karma has been
deprecated since 2023.

## When and why
- Faster startup, watch mode, and a modern API (`vi.fn`, `vi.spyOn`, `vi.useFakeTimers`, `vi.waitFor`, snapshots).
- Running in Node with jsdom needs **no Chrome in CI or Docker**. This POC's `node:24-bookworm` image runs the 54
  tests without installing a browser.
- Use `browsers: ["chromium"]` when you need real layout, focus or CSS behaviour.

## Migration notes (Karma/Jasmine → Vitest)
- The articles mention a `migrate-karma-to-vitest` migration and `refactor-jasmine-vitest` (with `--fake-async`).
  I did not run them in this POC (it was scaffolded fresh).
- By hand: change the `test` builder to `@angular/build:unit-test`, delete `karma.conf.js` and `src/test.ts`, and
  install `vitest` and `jsdom`. Set `"types": ["vitest/globals"]`.
- API mapping: `jasmine.createSpy` → `vi.fn()`, `spyOn(obj,'m').and.returnValue(x)` → `vi.spyOn(obj,'m').mockReturnValue(x)`,
  `toHaveBeenCalledOnceWith` → `toHaveBeenCalledExactlyOnceWith`, `jasmine.clock()` → `vi.useFakeTimers()`.
- `fakeAsync`/`tick` need zone.js. In zoneless apps use `await fixture.whenStable()`, real short waits, or
  `vi.useFakeTimers()`.

## Pitfalls
- jsdom is not a browser. There is no layout (`getBoundingClientRect` returns 0), and focus/pointer behaviour is
  approximate. For the Aria keyboard tests I dispatched `keydown` events by hand.
- `whenStable()` does not track a bare dynamic `import()` (such as `injectAsync`'s loader). Use `vi.waitFor(...)`
  (see `async-di-demo.spec.ts`).
- Unhandled rejections that fire after a test ends are reported as errors and fail the run. I hit one
  (`NG0205: Injector has already been destroyed`) when a test didn't await a pending `injectAsync` call. Fixed by
  awaiting it.
- npm 11 printed `install-scripts` warnings (esbuild/lmdb/msgpackr postinstall not run). Builds and tests still
  pass because esbuild ships platform packages.

## Interview Q&A
**Q1. What runs `ng test` in a new v21+ project?**
A. The `@angular/build:unit-test` builder, which builds with esbuild and runs Vitest. By default the DOM is jsdom in
Node.

**Q2. How would you run the same tests in a real browser?**
A. Set the `browsers` option (e.g. `ng test --browsers=chromium`) and install the Vitest browser provider
(Playwright).

**Q3. Do you need a `vitest.config.ts`?**
A. No. The builder configures Vitest. You can pass `runnerConfig` to merge in your own config.

**Q4. How do you test timers without `fakeAsync`?**
A. Use `vi.useFakeTimers()` plus `vi.advanceTimersByTime()`, or await short real delays, then `await fixture.whenStable()`.

**Q5. Is Karma removed?**
A. No. `runner: "karma"` is still a valid builder option in 22.3. Vitest is only the default.

## POC
- `angular.json` is unchanged from the scaffold. All 54 specs run on Vitest 5.1.2 and jsdom in the container.
- Example of Vitest-specific API in `async-di-demo.spec.ts`:

```ts
q(fixture, '#export').click();
// The dynamic import() is not tracked by whenStable(), so poll until the lazy chunk arrived.
await vi.waitFor(() => expect(fixture.componentInstance.exported()).toBe('CSV(3): a;b;c'));
```
