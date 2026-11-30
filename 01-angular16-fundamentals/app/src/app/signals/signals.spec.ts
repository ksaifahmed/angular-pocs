import { Injector, computed, effect, signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';
import { SignalsPageComponent } from './signals-page.component';

describe('Signals primitives (plain unit tests)', () => {
  it('signal: set / update and read by calling it', () => {
    const s = signal(1);
    s.set(5);
    s.update((v) => v * 2);
    expect(s()).toBe(10);
  });

  it('computed: lazy, memoized, recomputes only when a dependency changes', () => {
    const a = signal(2);
    let runs = 0;
    const squared = computed(() => {
      runs++;
      return a() * a();
    });
    expect(runs).toBe(0); // lazy: nothing computed until read
    expect(squared()).toBe(4);
    expect(squared()).toBe(4);
    expect(runs).toBe(1); // memoized
    a.set(3);
    expect(squared()).toBe(9);
    expect(runs).toBe(2);
    a.set(3); // same value (Object.is) -> no notification
    expect(squared()).toBe(9);
    expect(runs).toBe(2);
  });

  it('v16 default equality: objects/arrays are never "equal", so update() returning the same reference still notifies', () => {
    // v16 defaultEquals = (a, b) => (a === null || typeof a !== 'object') && Object.is(a, b)
    const list = signal<number[]>([1]);
    let runs = 0;
    const len = computed(() => {
      runs++;
      return list().length;
    });
    expect(len()).toBe(1);
    expect(runs).toBe(1);

    // Mutating in place WITHOUT telling the signal: nothing notifies, computed stays stale.
    list().push(2);
    expect(len()).toBe(1); // stale - classic pitfall
    expect(runs).toBe(1);

    // update() returning the SAME reference: in v16 this still counts as a change.
    list.update((l) => l);
    expect(len()).toBe(2);
    expect(runs).toBe(2);

    // set() with the same reference also notifies in v16.
    list.set(list());
    expect(len()).toBe(2);
    expect(runs).toBe(3);

    // Immutable update - the recommended style in every version.
    list.update((l) => [...l, 3]);
    expect(len()).toBe(3);
  });

  it('custom equal option can restore "same reference = no change" for objects', () => {
    const list = signal<number[]>([1], { equal: (a, b) => a === b });
    let runs = 0;
    const len = computed(() => {
      runs++;
      return list().length;
    });
    expect(len()).toBe(1);
    list.update((l) => {
      l.push(2);
      return l; // same reference -> considered equal -> no notification
    });
    expect(len()).toBe(1); // stale
    expect(runs).toBe(1);
    list.update((l) => [...l]);
    expect(len()).toBe(2);
  });

  it('toSignal reads an Observable synchronously (initialValue or BehaviorSubject)', () => {
    const subject = new BehaviorSubject(1);
    const injector = TestBed.inject(Injector);
    const sig = toSignal(subject, { injector, requireSync: true });
    expect(sig()).toBe(1);
    subject.next(2);
    expect(sig()).toBe(2);
  });
});

describe('effect() and toObservable (need an injection context + change detection in v16)', () => {
  it('effect re-runs after the signal changes once effects are flushed by change detection', () => {
    const fixture = TestBed.createComponent(SignalsPageComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges(); // flushes the initial effect run
    expect(cmp.effectLog).toEqual(['effect saw count = 0']);

    cmp.increment();
    cmp.increment(); // two writes before flush -> effect sees only the latest value
    expect(cmp.effectLog.length).toBe(1); // not run synchronously
    fixture.detectChanges();
    expect(cmp.effectLog).toEqual(['effect saw count = 0', 'effect saw count = 2']);
  });

  it('effect created with an explicit injector can be destroyed manually', () => {
    const injector = TestBed.inject(Injector);
    const s = signal('a');
    const seen: string[] = [];
    const ref = effect(() => seen.push(s()), { injector });
    TestBed.createComponent(SignalsPageComponent).detectChanges(); // any CD run flushes queued effects
    expect(seen).toEqual(['a']);
    ref.destroy();
    s.set('b');
    TestBed.createComponent(SignalsPageComponent).detectChanges();
    expect(seen).toEqual(['a']);
  });

  it('toObservable emits signal values (via an effect) into an RxJS pipeline', () => {
    const injector = TestBed.inject(Injector);
    const s = signal(1);
    const values: number[] = [];
    toObservable(s, { injector }).subscribe((v) => values.push(v));
    const fixture = TestBed.createComponent(SignalsPageComponent);
    fixture.detectChanges();
    expect(values).toEqual([1]);
    s.set(2);
    s.set(3); // glitch-free: only the settled value is emitted
    fixture.detectChanges();
    expect(values).toEqual([1, 3]);
  });
});

describe('SignalsPageComponent (DOM)', () => {
  it('renders signal + computed values and updates on click', () => {
    const fixture = TestBed.createComponent(SignalsPageComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('button.inc') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.count')?.textContent).toBe('1');
    expect(el.querySelector('.double')?.textContent).toBe('2');
    expect(el.querySelector('.parity')?.textContent).toBe('odd');
    (el.querySelector('button.reset') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.count')?.textContent).toBe('0');
  });

  it('adds todos immutably so computed summary updates', () => {
    const fixture = TestBed.createComponent(SignalsPageComponent);
    const cmp = fixture.componentInstance;
    cmp.addTodo('learn signals');
    cmp.addTodo('   '); // ignored
    cmp.addTodo('learn rxjs');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.todo-summary').textContent).toBe('2 todo(s)');
    expect(fixture.nativeElement.querySelectorAll('ul li').length).toBe(2);
  });

  it('toObservable -> debounce -> switchMap -> toSignal search', fakeAsync(() => {
    const fixture = TestBed.createComponent(SignalsPageComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.query') as HTMLInputElement;
    input.value = 'ang';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges(); // effect inside toObservable pushes 'ang'
    tick(299);
    fixture.detectChanges();
    expect(fixture.componentInstance.results()).toEqual([]); // still debouncing
    tick(1 + 200); // debounce done + fake latency
    fixture.detectChanges();
    expect(fixture.componentInstance.results()).toEqual(['Angular', 'AngularJS']);
    expect(fixture.nativeElement.querySelector('.results').textContent).toContain('Angular, AngularJS');
  }));
});
