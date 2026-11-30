import { Component, inject } from '@angular/core';
import { ApiConfig, CounterService, GreetingService, LegacyCounterService, ScopedLogger } from './services';

@Component({
  selector: 'app-service-demo',
  // ScopedLogger has autoProvided:false — provide it here, one instance per component.
  providers: [ScopedLogger],
  template: `
    <h2><code>&#64;Service()</code> <small>(v22)</small></h2>
    <section class="card">
      <p>CounterService.count = <b id="count">{{ counter.count() }}</b></p>
      <button type="button" id="inc" (click)="increment()">increment</button>
      <p id="greeting">{{ greeter.greet('Ada') }}</p>
      <p>ApiConfig (factory) baseUrl: <code id="base-url">{{ api.baseUrl }}</code></p>
      <p>Legacy &#64;Injectable counter: {{ legacy.count() }}</p>
      <p>ScopedLogger lines: <span id="log-count">{{ logger.lines.length }}</span></p>
    </section>
  `,
})
export class ServiceDemo {
  readonly counter = inject(CounterService);
  readonly greeter = inject(GreetingService);
  readonly api = inject(ApiConfig);
  readonly legacy = inject(LegacyCounterService);
  readonly logger = inject(ScopedLogger);

  increment() {
    this.counter.increment();
    this.logger.log(`incremented to ${this.counter.count()}`);
  }
}
