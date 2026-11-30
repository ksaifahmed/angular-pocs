import { Injectable } from '@angular/core';

/** Collects lifecycle hook calls so the page can render a visible log. */
@Injectable({ providedIn: 'root' })
export class LifecycleLogService {
  readonly entries: string[] = [];

  log(entry: string): void {
    this.entries.push(entry);
  }

  clear(): void {
    this.entries.length = 0;
  }
}
