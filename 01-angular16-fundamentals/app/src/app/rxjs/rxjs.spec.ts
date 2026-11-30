import { TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { Component } from '@angular/core';
import { NgIf } from '@angular/common';
import { FlatteningKind, runFlattening } from './flattening';
import { FlatteningDemoComponent } from './flattening-demo.component';
import { SearchBoxComponent } from './search-box.component';
import { SearchService } from './search.service';
import { ConfigService } from './config.service';
import { AsyncTickerComponent, LeakyTickerComponent, SafeTickerComponent, TrackedTicker } from './leak-demo.component';
import { RxjsPageComponent } from './rxjs-page.component';

/** Collects [value, virtual ms] pairs using fakeAsync's patched clock. */
function record(kind: FlatteningKind): { log: string[]; complete: () => boolean } {
  const start = Date.now();
  const log: string[] = [];
  let done = false;
  runFlattening(kind).subscribe({
    next: (v) => log.push(`${v}@${Date.now() - start}`),
    complete: () => (done = true),
  });
  return { log, complete: () => done };
}

describe('Flattening operators (same clicks, different semantics)', () => {
  it('mergeMap: all requests run concurrently, results in completion order', fakeAsync(() => {
    const r = record('mergeMap');
    tick(1000);
    expect(r.log).toEqual(['response 2@150', 'response 1@250', 'response 3@350']);
    expect(r.complete()).toBeTrue();
  }));

  it('concatMap: queued one after another, source order preserved', fakeAsync(() => {
    const r = record('concatMap');
    tick(1000);
    expect(r.log).toEqual(['response 1@250', 'response 2@300', 'response 3@450']);
  }));

  it('switchMap: a new click cancels the in-flight request', fakeAsync(() => {
    const r = record('switchMap');
    tick(1000);
    expect(r.log).toEqual(['response 2@150', 'response 3@350']); // #1 cancelled at 100ms
  }));

  it('exhaustMap: clicks are ignored while a request is in flight', fakeAsync(() => {
    const r = record('exhaustMap');
    tick(1000);
    expect(r.log).toEqual(['response 1@250']); // #2 and #3 dropped
  }));

  it('partial timeline: at 200ms only mergeMap and switchMap have produced anything', fakeAsync(() => {
    const merge = record('mergeMap');
    const concat = record('concatMap');
    const sw = record('switchMap');
    const ex = record('exhaustMap');
    tick(200);
    expect(merge.log.length).toBe(1);
    expect(sw.log.length).toBe(1);
    expect(concat.log.length).toBe(0);
    expect(ex.log.length).toBe(0);
    tick(800);
  }));

  it('demo component renders the results for the clicked operator', fakeAsync(() => {
    const fixture = TestBed.createComponent(FlatteningDemoComponent);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.run-switchMap') as HTMLButtonElement).click();
    tick(1000);
    fixture.detectChanges();
    const cell = fixture.nativeElement.querySelector('.result-switchMap') as HTMLElement;
    expect(cell.textContent).toContain('response 2 @150ms | response 3 @350ms');
  }));
});

describe('SearchBoxComponent (debounceTime + distinctUntilChanged + switchMap)', () => {
  function setup() {
    const fixture = TestBed.createComponent(SearchBoxComponent);
    const service = TestBed.inject(SearchService);
    service.calls = [];
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input.search') as HTMLInputElement;
    const typeText = (v: string) => {
      input.value = v;
      input.dispatchEvent(new Event('input'));
    };
    return { fixture, service, typeText };
  }

  it('only calls the backend after the user pauses for 300ms', fakeAsync(() => {
    const { fixture, service, typeText } = setup();
    typeText('a');
    tick(100);
    typeText('an');
    tick(100);
    typeText('ang');
    tick(299);
    expect(service.calls).toEqual([]);
    tick(1);
    expect(service.calls).toEqual(['ang']);
    tick(SearchService.LATENCY_MS);
    fixture.detectChanges();
    const items = Array.from(fixture.nativeElement.querySelectorAll('.results li')).map((li) => (li as HTMLElement).textContent);
    expect(items).toEqual(['Angular', 'AngularJS']);
  }));

  it('distinctUntilChanged skips a term that is unchanged after trimming', fakeAsync(() => {
    const { service, typeText } = setup();
    typeText('vue');
    tick(300);
    typeText('vue  ');
    tick(300);
    expect(service.calls).toEqual(['vue']);
    tick(SearchService.LATENCY_MS);
  }));

  it('switchMap discards a slow response when a newer term arrives', fakeAsync(() => {
    const { fixture, service, typeText } = setup();
    typeText('re'); // t=0
    tick(400); // t=400: 're' emitted at 300, its request would answer at 800
    typeText('svelte'); // debounced -> emitted at 700, cancelling the 're' request
    tick(300); // t=700
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.results li').length).toBe(0); // 're' never arrived
    tick(SearchService.LATENCY_MS); // t=1200: 'svelte' answers
    fixture.detectChanges();
    expect(service.calls).toEqual(['re', 'svelte']);
    const items = Array.from(fixture.nativeElement.querySelectorAll('.results li')).map((li) => (li as HTMLElement).textContent);
    expect(items).toEqual(['Svelte']);
  }));
});

describe('shareReplay', () => {
  it('runs the source once for many subscribers and replays the cached value to late subscribers', fakeAsync(() => {
    const svc = new ConfigService();
    const received: string[] = [];
    svc.config$.subscribe((c) => received.push('a:' + c.theme));
    svc.config$.subscribe((c) => received.push('b:' + c.theme));
    tick(300);
    svc.config$.subscribe((c) => received.push('late:' + c.theme)); // synchronous replay
    expect(received).toEqual(['a:dark', 'b:dark', 'late:dark']);
    expect(svc.fetchCount).toBe(1);
  }));

  it('without shareReplay every subscriber triggers its own request', fakeAsync(() => {
    const svc = new ConfigService();
    svc.configNoCache$.subscribe();
    svc.configNoCache$.subscribe();
    svc.configNoCache$.subscribe();
    tick(300);
    expect(svc.fetchCountNoCache).toBe(3);
  }));

  it('page: 3 async pipes -> 1 shared request vs 3 unshared', fakeAsync(() => {
    const fixture = TestBed.createComponent(RxjsPageComponent);
    const config = TestBed.inject(ConfigService);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.load-config') as HTMLButtonElement).click();
    fixture.detectChanges();
    tick(300);
    fixture.detectChanges();
    expect(config.fetchCount).toBe(1);
    expect(config.fetchCountNoCache).toBe(3);
    expect(fixture.nativeElement.querySelector('.fetch-counts').textContent).toContain(
      'requests with shareReplay: 1, without: 3'
    );
    fixture.destroy();
    discardPeriodicTasks(); // tickers on the same page
  }));
});

@Component({
  standalone: true,
  imports: [NgIf, LeakyTickerComponent, SafeTickerComponent, AsyncTickerComponent],
  template: `
    <app-leaky-ticker *ngIf="show === 'leaky'"></app-leaky-ticker>
    <app-safe-ticker *ngIf="show === 'safe'"></app-safe-ticker>
    <app-async-ticker *ngIf="show === 'async'"></app-async-ticker>
  `,
})
class TickerHostComponent {
  show: 'leaky' | 'safe' | 'async' | null = null;
}

describe('Avoiding subscription leaks', () => {
  function mountAndDestroy(kind: 'leaky' | 'safe' | 'async') {
    const fixture = TestBed.createComponent(TickerHostComponent);
    const ticker = TestBed.inject(TrackedTicker);
    ticker.active = 0;
    fixture.componentInstance.show = kind;
    fixture.detectChanges();
    expect(ticker.active).withContext('while mounted').toBe(1);
    tick(2000);
    fixture.detectChanges();
    const leaky = fixture.debugElement.query((d) => d.name === 'app-leaky-ticker')?.componentInstance as
      | LeakyTickerComponent
      | undefined;
    fixture.componentInstance.show = null; // destroys the child
    fixture.detectChanges();
    return { ticker, leaky };
  }

  it('takeUntilDestroyed unsubscribes on destroy', fakeAsync(() => {
    expect(mountAndDestroy('safe').ticker.active).toBe(0);
  }));

  it('async pipe unsubscribes on destroy', fakeAsync(() => {
    expect(mountAndDestroy('async').ticker.active).toBe(0);
  }));

  it('a manual subscribe without cleanup LEAKS (keeps running after destroy)', fakeAsync(() => {
    const { ticker, leaky } = mountAndDestroy('leaky');
    expect(ticker.active).toBe(1);
    const before = leaky!.value;
    tick(3000);
    expect(leaky!.value).toBe(before + 3); // destroyed component still being updated
    leaky!.subscription!.unsubscribe(); // clean up so the test itself doesn't leak
    expect(ticker.active).toBe(0);
  }));
});
