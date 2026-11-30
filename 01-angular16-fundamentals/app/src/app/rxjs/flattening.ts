import { Observable, concatMap, exhaustMap, map, merge, mergeMap, switchMap, timer } from 'rxjs';

export type FlatteningKind = 'mergeMap' | 'concatMap' | 'switchMap' | 'exhaustMap';

export interface FakeRequest {
  id: number;
  /** ms after start when the "click" happens */
  at: number;
  /** ms the fake HTTP call takes */
  takes: number;
}

/**
 * Three "clicks" at t=0/100/200ms, each triggering a request with a different latency.
 * Chosen so every operator yields a different result:
 *   mergeMap   -> 2 (150ms), 1 (250ms), 3 (350ms)   concurrent, completion order
 *   concatMap  -> 1 (250ms), 2 (300ms), 3 (450ms)   queued, source order
 *   switchMap  -> 2 (150ms), 3 (350ms)              1 cancelled when 2 arrives
 *   exhaustMap -> 1 (250ms)                         2 and 3 ignored while 1 is busy
 */
export const REQUESTS: FakeRequest[] = [
  { id: 1, at: 0, takes: 250 },
  { id: 2, at: 100, takes: 50 },
  { id: 3, at: 200, takes: 150 },
];

export function clicks$(requests: FakeRequest[] = REQUESTS): Observable<FakeRequest> {
  return merge(...requests.map((r) => timer(r.at).pipe(map(() => r))));
}

export function fakeRequest(r: FakeRequest): Observable<string> {
  return timer(r.takes).pipe(map(() => `response ${r.id}`));
}

const OPERATORS = {
  mergeMap: (fn: (r: FakeRequest) => Observable<string>) => mergeMap(fn),
  concatMap: (fn: (r: FakeRequest) => Observable<string>) => concatMap(fn),
  switchMap: (fn: (r: FakeRequest) => Observable<string>) => switchMap(fn),
  exhaustMap: (fn: (r: FakeRequest) => Observable<string>) => exhaustMap(fn),
} as const;

/** Runs the same click stream through the chosen flattening operator. */
export function runFlattening(kind: FlatteningKind, requests: FakeRequest[] = REQUESTS): Observable<string> {
  return clicks$(requests).pipe(OPERATORS[kind](fakeRequest));
}
