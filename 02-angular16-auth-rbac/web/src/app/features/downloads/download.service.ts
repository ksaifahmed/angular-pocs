import { HttpClient, HttpErrorResponse, HttpEvent, HttpEventType } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, filter, from, map, switchMap, throwError } from 'rxjs';
import { ProblemDetails } from '../../core/forms/server-validation';

export type DownloadEvent =
  | { state: 'progress'; loaded: number; total?: number; percent?: number }
  | { state: 'done'; blob: Blob; filename: string };

export class DownloadError extends Error {
  constructor(readonly problem: ProblemDetails, readonly status: number) {
    super(problem.title ?? `Download failed (${status})`);
  }
}

/**
 * Extracts the file name from a Content-Disposition header.
 * Precedence per RFC 6266: filename* (RFC 5987, UTF-8 percent-encoded) > quoted filename > bare filename.
 *   attachment; filename=Quartalsbericht-Z_rich.csv; filename*=UTF-8''Quartalsbericht-Z%C3%BCrich.csv
 */
export function parseContentDispositionFilename(header: string | null | undefined): string | null {
  if (!header) return null;

  const star = /filename\*\s*=\s*([^';]*)'[^']*'([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[2].trim().replace(/^"(.*)"$/, '$1'));
    } catch {
      /* malformed percent-encoding: fall back to plain filename */
    }
  }

  const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/i.exec(header);
  if (quoted) return quoted[1].replace(/\\(.)/g, '$1');

  const bare = /filename\s*=\s*([^;]+)/i.exec(header);
  if (bare) return bare[1].trim();

  return null;
}

/**
 * When we request `responseType: 'blob'`, Angular gives us the ERROR body as a Blob too — even when the
 * server sent `application/problem+json`. Read it back as text and parse it.
 */
export async function problemFromError(err: unknown): Promise<{ problem: ProblemDetails; status: number }> {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body instanceof Blob) {
      const text = await body.text();
      try {
        return { problem: JSON.parse(text) as ProblemDetails, status: err.status };
      } catch {
        return { problem: { title: text || err.statusText || 'Download failed', status: err.status }, status: err.status };
      }
    }
    if (body && typeof body === 'object') return { problem: body as ProblemDetails, status: err.status };
    return { problem: { title: err.message, status: err.status }, status: err.status };
  }
  return { problem: { title: err instanceof Error ? err.message : 'Download failed' }, status: 0 };
}

@Injectable({ providedIn: 'root' })
export class DownloadService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  /** Streams progress events and finally the blob + parsed file name. */
  download(url: string, fallbackName = 'download'): Observable<DownloadEvent> {
    return this.http
      .get(url, { responseType: 'blob', observe: 'events', reportProgress: true })
      .pipe(
        map((event: HttpEvent<Blob>): DownloadEvent | null => {
          switch (event.type) {
            case HttpEventType.DownloadProgress: {
              const total = event.total; // undefined if the server sent no Content-Length (e.g. chunked)
              return {
                state: 'progress',
                loaded: event.loaded,
                total,
                percent: total ? Math.round((100 * event.loaded) / total) : undefined,
              };
            }
            case HttpEventType.Response:
              return {
                state: 'done',
                blob: event.body as Blob,
                // Only readable cross-origin because the API exposes it: WithExposedHeaders("Content-Disposition").
                filename: parseContentDispositionFilename(event.headers.get('Content-Disposition')) ?? fallbackName,
              };
            default:
              return null; // Sent, ResponseHeader, UploadProgress, User
          }
        }),
        filter((e): e is DownloadEvent => e !== null),
        catchError(err =>
          from(problemFromError(err)).pipe(switchMap(({ problem, status }) => throwError(() => new DownloadError(problem, status)))),
        ),
      );
  }

  /** Hands the blob to the browser's download manager and frees the memory afterwards. */
  saveBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = this.document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    this.document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoke on the next tick: revoking synchronously can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /** Convenience: download + save; emits progress events. */
  downloadAndSave(url: string, fallbackName?: string): Observable<DownloadEvent> {
    return defer(() => this.download(url, fallbackName)).pipe(
      map(e => {
        if (e.state === 'done') this.saveBlob(e.blob, e.filename);
        return e;
      }),
    );
  }
}
