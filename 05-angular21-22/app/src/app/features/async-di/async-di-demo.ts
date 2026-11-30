import { Component, debounced, injectAsync, signal } from '@angular/core';

export const SEARCH_DEBOUNCE_MS = 300;

@Component({
  selector: 'app-async-di-demo',
  templateUrl: './async-di-demo.html',
})
export class AsyncDiDemo {
  /** v22: returns `() => Promise<ReportExporter>`; the chunk is only fetched when first called. */
  private readonly exporter = injectAsync(() =>
    import('./report-exporter.service').then((m) => m.ReportExporter),
  );
  readonly exported = signal('');

  async exportReport() {
    const svc = await this.exporter();
    this.exported.set(svc.export(['a', 'b', 'c']));
  }

  /** v22 (experimental): debounced() returns a Resource<T>, not a Signal<T>. */
  readonly query = signal('');
  readonly debouncedQuery = debounced(() => this.query(), SEARCH_DEBOUNCE_MS);
}
