import { Service } from '@angular/core';

/** Lazily loaded service. Must be auto-provided (@Service() or providedIn:'root') for injectAsync. */
@Service()
export class ReportExporter {
  static instances = 0;
  constructor() {
    ReportExporter.instances++;
  }
  export(rows: string[]): string {
    return `CSV(${rows.length}): ${rows.join(';')}`;
  }
}
