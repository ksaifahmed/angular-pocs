import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export const FRAMEWORKS = ['Angular', 'AngularJS', 'React', 'Preact', 'Vue', 'Svelte', 'Solid', 'Qwik'];

/** Fake backend call: filters a static list and answers after `latencyMs`. */
export function fakeFrameworkSearch(term: string, latencyMs = 200): Observable<string[]> {
  const t = term.trim().toLowerCase();
  const result = t ? FRAMEWORKS.filter((f) => f.toLowerCase().includes(t)) : [];
  return of(result).pipe(delay(latencyMs));
}
