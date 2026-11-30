import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { q, text } from '../../../testing/dom';
import { ServiceDemo } from './service-demo';
import { ApiConfig, CounterService, GreetingService, LegacyCounterService, ScopedLogger } from './services';

describe('@Service() decorator (v22)', () => {
  it('is provided in root automatically (singleton), like @Injectable({providedIn: "root"})', () => {
    const a = TestBed.inject(CounterService);
    const b = TestBed.inject(CounterService);
    expect(a).toBe(b);
    expect(a).toBeInstanceOf(CounterService);
    expect(TestBed.inject(LegacyCounterService)).toBeInstanceOf(LegacyCounterService);
  });

  it('supports inject() field initializers', () => {
    TestBed.inject(CounterService).increment();
    expect(TestBed.inject(GreetingService).greet('Ada')).toBe('Hello Ada, counter is 1');
  });

  it('{ autoProvided: false } is NOT available from root', () => {
    expect(() => TestBed.inject(ScopedLogger)).toThrowError(/No provider|NG0201/);
  });

  it('{ autoProvided: false } works once listed in a providers array (one instance per injector)', () => {
    @Component({ selector: 'app-x', providers: [ScopedLogger], template: '' })
    class X {
      readonly logger = inject(ScopedLogger);
    }
    const one = TestBed.createComponent(X).componentInstance.logger;
    const two = TestBed.createComponent(X).componentInstance.logger;
    expect(one).toBeInstanceOf(ScopedLogger);
    expect(one).not.toBe(two);
  });

  it('{ factory } provides the factory result for the class token (factory runs in injection context)', () => {
    const cfg = TestBed.inject(ApiConfig);
    expect(cfg.baseUrl).toBe('/api');
    expect(cfg.counter).toBe(TestBed.inject(CounterService));
  });

  it('can still be overridden in tests with a regular provider', () => {
    TestBed.overrideProvider(GreetingService, { useValue: { greet: () => 'mocked' } });
    expect(TestBed.inject(GreetingService).greet('x')).toBe('mocked');
  });

  it('demo component: root service shared, scoped logger local', async () => {
    const fixture = TestBed.createComponent(ServiceDemo);
    await fixture.whenStable();
    q(fixture, '#inc').click();
    q(fixture, '#inc').click();
    await fixture.whenStable();
    expect(text(fixture, '#count')).toBe('2');
    expect(text(fixture, '#greeting')).toBe('Hello Ada, counter is 2');
    expect(text(fixture, '#base-url')).toBe('/api');
    expect(TestBed.inject(CounterService).count()).toBe(2);
    expect(fixture.componentInstance.logger.lines).toEqual(['incremented to 1', 'incremented to 2']);
  });
});
