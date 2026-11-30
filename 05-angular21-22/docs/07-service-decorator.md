# 07: The `@Service()` decorator (v22)

## What it is
A new class decorator in `@angular/core`, marked `@publicApi` in the 22.3 typings:

```ts
interface ServiceDecorator {
  (): TypeDecorator;                                              // auto-provided in root
  (options: { autoProvided: false }): TypeDecorator;              // NOT provided automatically
  <T>(options: { autoProvided?: true; factory: () => T }): …;     // root, value from factory
  (options?: { autoProvided?: true }): TypeDecorator;
}
```

- `@Service()` is equivalent to `@Injectable({ providedIn: 'root' })`: a tree-shakable root singleton.
- `@Service({ autoProvided: false })` is not registered anywhere. You list it in a `providers` array, like a bare
  `@Injectable()`.
- `@Service({ factory })`: the token resolves to the factory's return value. The factory runs in an injection
  context, so `inject()` works inside it.
- **Constructor DI is not allowed.** A `@Service` class with constructor parameters fails to compile with
  **`NG2028: @Service class cannot use constructor dependency injection. Use the inject function instead.`**
  I verified this in the POC build, and it applies **even when `factory` is given**. Use `inject()` in field
  initializers.

## What it replaces
`@Injectable({ providedIn: 'root' })`, the most common DI declaration. `@Injectable` is not deprecated, and its
other options (`providedIn: 'platform'`, `useFactory`, `useClass`…) are still there.

## When and why
- Any app-wide singleton service: shorter, intention-revealing, and it nudges you towards `inject()`.
- `autoProvided: false` for services that must be scoped to a component, route or environment injector.
- `factory` for configuration objects or abstract tokens with a computed implementation.

## Migration notes
- `ng generate service x` in CLI 22.3 now emits `@Service()` (verified: `import { Service } from '@angular/core'; @Service() export class Data {}`).
  Per the articles, `--injectable` keeps the old style.
- There is an **opt-in** schematic, `ng g @angular/core:service-migration` (*"Converts @Injectable to @Service where
  applicable"*, listed in `@angular/core/schematics/collection.json`). It is **not** part of `ng update`.
- Convert constructor injection first: `ng g @angular/core:inject-migration`.

## Pitfalls
- NG2028 if you keep constructor parameters (see above).
- `injectAsync()` requires the lazily loaded service to be auto-provided, so use `@Service()` or `providedIn: 'root'`.
- `TestBed.inject(ScopedService)` for an `autoProvided:false` service throws `NG0201 No provider` (tested).
- Overriding still works: `TestBed.overrideProvider(MyService, { useValue })` (tested).

## Interview Q&A
**Q1. What is `@Service()` shorthand for?**
A. `@Injectable({ providedIn: 'root' })`.

**Q2. How do you get a non-root, per-component instance?**
A. Use `@Service({ autoProvided: false })` and add it to the component's `providers`. Each component injector gets
its own instance (tested).

**Q3. Can a `@Service` have constructor parameters?**
A. No. The compiler rejects it with NG2028. Use `inject()`.

**Q4. Is `@Injectable` deprecated?**
A. No. It still covers the cases `@Service` doesn't, such as `providedIn: 'platform'`, `useClass`, `useExisting`.

**Q5. How do you migrate an existing codebase?**
A. Run `inject-migration` first, then the opt-in `service-migration` schematic. New code gets `@Service()` from
`ng g service`.

## POC code (`app/src/app/features/service/services.ts`)

```ts
@Service()
export class CounterService {
  readonly count = signal(0);
  increment() { this.count.update((c) => c + 1); }
}

@Service({ autoProvided: false })
export class ScopedLogger { readonly lines: string[] = []; log(l: string) { this.lines.push(l); } }

/** a constructor with params is rejected (NG2028) even with `factory` → abstract class token */
@Service({ factory: () => ({ baseUrl: '/api', counter: inject(CounterService) }) })
export abstract class ApiConfig {
  abstract readonly baseUrl: string;
  abstract readonly counter: CounterService;
}

@Service()
export class GreetingService {
  private readonly counter = inject(CounterService);
  greet(name: string) { return `Hello ${name}, counter is ${this.counter.count()}`; }
}
```

There are 7 tests: root singleton, inject() fields, autoProvided:false not in root, scoped instance per injector,
factory value, overrideProvider, and a demo component.
