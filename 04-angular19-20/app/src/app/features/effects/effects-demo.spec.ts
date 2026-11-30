import { effect, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DraftStore, EffectsDemo } from './effects-demo';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('effect() / afterRenderEffect() / toSignal() (stable in v20)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('root effect: runs once initially, re-runs on change; TestBed.tick() flushes it (v20 API)', () => {
    const count = signal(0);
    const seen: number[] = [];
    TestBed.runInInjectionContext(() => effect(() => seen.push(count())));

    expect(seen).toEqual([]); // effects are scheduled, never run synchronously on creation
    TestBed.tick();
    expect(seen).toEqual([0]);

    count.set(1);
    count.set(2); // batched - only the latest value is observed
    TestBed.tick();
    expect(seen).toEqual([0, 2]);
  });

  it('effects may write signals without allowSignalWrites (v19+)', async () => {
    const fixture = TestBed.createComponent(EffectsDemo);
    const cmp = fixture.componentInstance;
    await fixture.whenStable();

    cmp.draft.set('a');
    await fixture.whenStable();
    cmp.draft.set('ab');
    await fixture.whenStable();

    expect(cmp.history()).toEqual(['a', 'ab']);
    expect(fixture.nativeElement.querySelector('[data-testid=history]').textContent).toBe('2');
  });

  it('onCleanup cancels the previous run (debounce) and runs on destroy', async () => {
    const store = TestBed.inject(DraftStore);
    const fixture = TestBed.createComponent(EffectsDemo);
    const cmp = fixture.componentInstance;
    await fixture.whenStable();

    cmp.draft.set('h');
    await fixture.whenStable();
    cmp.draft.set('he');
    await fixture.whenStable();
    cmp.draft.set('hello');
    await fixture.whenStable();
    await wait(400);

    expect(store.saved).toEqual(['hello']); // initial '' and the intermediate drafts were cancelled

    cmp.draft.set('bye');
    await fixture.whenStable();
    fixture.destroy(); // cleanup clears the pending timeout
    await wait(400);
    expect(store.saved).toEqual(['hello']);
  });

  it('afterRenderEffect reads the DOM after rendering', async () => {
    const fixture = TestBed.createComponent(EffectsDemo);
    const cmp = fixture.componentInstance;
    await fixture.whenStable();
    expect(cmp.measured()).toBe(80);

    cmp.width.set(200);
    await fixture.whenStable();
    expect(cmp.measured()).toBe(200);
    expect(fixture.nativeElement.querySelector('[data-testid=measured]').textContent).toBe('200');
  });

  it('toSignal exposes an Observable as a signal', async () => {
    const fixture = TestBed.createComponent(EffectsDemo);
    const cmp = fixture.componentInstance;
    expect(cmp.clickCount()).toBe(0);
    cmp.clicks$.next();
    cmp.clicks$.next();
    expect(cmp.clickCount()).toBe(2);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-testid=clicks]').textContent).toBe('2');
  });
});
