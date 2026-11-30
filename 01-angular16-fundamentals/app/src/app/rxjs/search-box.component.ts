import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Observable, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs';
import { SearchService } from './search.service';

/**
 * Classic type-ahead:
 *  debounceTime(300)       wait for a 300ms pause in typing
 *  map(trim)               normalise
 *  distinctUntilChanged()  skip if the term did not actually change ("ang" -> "ang ")
 *  switchMap               cancel the in-flight request when a new term arrives
 *  async pipe              subscribes/unsubscribes for us (no leak)
 */
@Component({
  selector: 'app-search-box',
  standalone: true,
  imports: [ReactiveFormsModule, AsyncPipe, NgFor, NgIf],
  template: `
    <input class="search" [formControl]="term" placeholder="Search frameworks..." />
    <ul class="results">
      <li *ngFor="let r of results$ | async">{{ r }}</li>
    </ul>
    <p class="calls">Backend calls: {{ service.calls.length }} {{ service.calls.length ? '(' + service.calls.join(', ') + ')' : '' }}</p>
  `,
})
export class SearchBoxComponent {
  readonly service = inject(SearchService);
  readonly term = new FormControl('', { nonNullable: true });

  readonly results$: Observable<string[]> = this.term.valueChanges.pipe(
    debounceTime(300),
    map((t) => t.trim()),
    distinctUntilChanged(),
    switchMap((t) => this.service.search(t))
  );
}
