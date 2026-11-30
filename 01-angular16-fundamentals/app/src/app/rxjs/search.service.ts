import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { fakeFrameworkSearch } from '../signals/fake-search';

@Injectable({ providedIn: 'root' })
export class SearchService {
  /** Deliberately slower than the 300ms debounce so switchMap cancellation is observable. */
  static readonly LATENCY_MS = 500;
  /** How many "HTTP calls" were made - lets tests prove debounce/distinct work. */
  calls: string[] = [];

  search(term: string): Observable<string[]> {
    this.calls.push(term);
    return fakeFrameworkSearch(term, SearchService.LATENCY_MS);
  }
}
