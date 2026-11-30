import { inject, Injectable, Service, signal } from '@angular/core';

/** v22: `@Service()` === `@Injectable({ providedIn: 'root' })` — tree-shakable root singleton. */
@Service()
export class CounterService {
  readonly count = signal(0);
  increment() {
    this.count.update((c) => c + 1);
  }
}

/** The pre-v22 spelling, for comparison. Still fully supported. */
@Injectable({ providedIn: 'root' })
export class LegacyCounterService {
  readonly count = signal(0);
}

/** `autoProvided: false` => NOT available from root; must be listed in some `providers` array. */
@Service({ autoProvided: false })
export class ScopedLogger {
  readonly lines: string[] = [];
  log(line: string) {
    this.lines.push(line);
  }
}

/** `factory` => auto-provided in root, value produced by the factory (runs in an injection context).
 * NOTE: a constructor with parameters is rejected (NG2028) even with `factory`, so the token is an abstract class. */
@Service({ factory: () => ({ baseUrl: '/api', counter: inject(CounterService) }) })
export abstract class ApiConfig {
  abstract readonly baseUrl: string;
  abstract readonly counter: CounterService;
}

/** Services use `inject()` (constructor-parameter DI is not supported with @Service). */
@Service()
export class GreetingService {
  private readonly counter = inject(CounterService);
  greet(name: string) {
    return `Hello ${name}, counter is ${this.counter.count()}`;
  }
}
