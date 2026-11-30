import { NgFor } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FlatteningKind, REQUESTS, runFlattening } from './flattening';

@Component({
  selector: 'app-flattening-demo',
  standalone: true,
  imports: [NgFor],
  template: `
    <p>
      Clicks:
      <span *ngFor="let r of requests">#{{ r.id }} at {{ r.at }}ms (takes {{ r.takes }}ms); </span>
    </p>
    <button type="button" *ngFor="let k of kinds" [class]="'run-' + k" (click)="run(k)">{{ k }}</button>
    <table>
      <tr *ngFor="let k of kinds">
        <th>{{ k }}</th>
        <td [class]="'result-' + k">{{ results[k].join(' | ') }}</td>
      </tr>
    </table>
  `,
})
export class FlatteningDemoComponent {
  readonly kinds: FlatteningKind[] = ['mergeMap', 'concatMap', 'switchMap', 'exhaustMap'];
  readonly requests = REQUESTS;
  results: Record<FlatteningKind, string[]> = { mergeMap: [], concatMap: [], switchMap: [], exhaustMap: [] };
  private readonly destroyRef = inject(DestroyRef);

  run(kind: FlatteningKind): void {
    const start = Date.now();
    this.results[kind] = [];
    runFlattening(kind)
      // outside the constructor we must pass the DestroyRef explicitly
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((r) => this.results[kind].push(`${r} @${Date.now() - start}ms`));
  }
}
