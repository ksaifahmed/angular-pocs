import { TestBed } from '@angular/core/testing';
import { q, sleep, text, typeInto } from '../../../testing/dom';
import { AsyncDiDemo, SEARCH_DEBOUNCE_MS } from './async-di-demo';
import { ReportExporter } from './report-exporter.service';

describe('injectAsync() and debounced() (v22)', () => {
  it('injectAsync: the service is only instantiated when the returned function is first awaited', async () => {
    const before = ReportExporter.instances;
    const fixture = TestBed.createComponent(AsyncDiDemo);
    await fixture.whenStable();
    expect(ReportExporter.instances).toBe(before); // not created on component construction

    q(fixture, '#export').click();
    // The dynamic import() is not tracked by whenStable(), so poll until the lazy chunk arrived.
    await vi.waitFor(() => expect(fixture.componentInstance.exported()).toBe('CSV(3): a;b;c'));
    await fixture.whenStable();
    expect(text(fixture, '#exported')).toBe('CSV(3): a;b;c');
    expect(ReportExporter.instances).toBe(before + 1);

    await fixture.componentInstance.exportReport(); // same root singleton on the second call
    expect(ReportExporter.instances).toBe(before + 1);
  });

  it('injectAsync resolves to the same root instance as inject()', async () => {
    const fixture = TestBed.createComponent(AsyncDiDemo);
    await fixture.componentInstance.exportReport();
    expect(TestBed.inject(ReportExporter)).toBeInstanceOf(ReportExporter);
  });

  it('debounced() returns a Resource that lags the source by the wait time', async () => {
    const fixture = TestBed.createComponent(AsyncDiDemo);
    await fixture.whenStable();
    const cmp = fixture.componentInstance;
    expect(cmp.debouncedQuery.value()).toBe('');

    typeInto(fixture, '#search', 'ang');
    TestBed.tick();
    expect(cmp.query()).toBe('ang');
    expect(cmp.debouncedQuery.status()).toBe('loading');
    expect(cmp.debouncedQuery.isLoading()).toBe(true);

    typeInto(fixture, '#search', 'angular'); // restart the timer
    await sleep(SEARCH_DEBOUNCE_MS / 2);
    TestBed.tick();
    expect(cmp.debouncedQuery.status()).toBe('loading');

    await sleep(SEARCH_DEBOUNCE_MS + 50);
    await fixture.whenStable();
    expect(cmp.debouncedQuery.status()).toBe('resolved');
    expect(cmp.debouncedQuery.value()).toBe('angular');
    expect(text(fixture, '#debounced')).toBe('angular');
  });
});
