# 04 - File downloads (blob, progress, Content-Disposition, errors)

## What

A protected file can't be downloaded with a plain `<a href>`: the browser wouldn't send the Bearer token. So the SPA
fetches it with `HttpClient` (interceptors attach the token and handle refresh), receives a `Blob`, and hands it to the
browser via an object URL.

Pieces:
1. **API** returns bytes with `Content-Type`, `Content-Length` and `Content-Disposition: attachment; filename=...; filename*=UTF-8''...`
2. **CORS** must *expose* `Content-Disposition`, otherwise JS can't read it cross-origin.
3. **Angular**: `http.get(url, { responseType: 'blob', observe: 'events', reportProgress: true })`
4. Parse the file name (prefer `filename*`), `URL.createObjectURL(blob)`, click a hidden `<a download>`, `URL.revokeObjectURL`.
5. **Errors**: with `responseType: 'blob'` the *error body* is also a Blob - even if the server sent
   `application/problem+json`. Read it with `blob.text()` and `JSON.parse`.

## When / why / trade-offs

| Approach | Pros | Cons |
|---|---|---|
| **HttpClient + Blob** (POC) | Works with Bearer tokens and interceptors (refresh!), progress, typed error handling | Whole file is buffered in memory before saving - fine for MBs, bad for GBs |
| `<a href>` + cookie auth | Streaming, browser's native download UI, no memory cost | Needs cookie auth (CSRF considerations) |
| Short-lived signed URL (SAS/pre-signed S3) | Streaming, offloads the API, CDN-friendly | Extra endpoint to mint the URL; URL is a bearer secret for its lifetime |
| `showSaveFilePicker` + streams | True streaming to disk | Chromium only |

## API - `api/Endpoints/FileEndpoints.cs`

```csharp
public const string ReportBaseName = "Quartalsbericht-Zürich";   // non-ASCII on purpose

files.MapGet("/report", (string? format, int? rows) => {
    ...
    // Results.File sets Content-Length (needed for progress 'total') and Content-Disposition.
    return Results.File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv; charset=utf-8", $"{ReportBaseName}.csv");
});

files.MapGet("/broken", () => Results.Problem(statusCode: 404, title: "Report not available",
    detail: "The requested report has not been generated yet.",
    extensions: new Dictionary<string, object?> { ["reportId"] = "missing-2024-Q3" }));
```

Resulting header (from the smoke test):
```
content-disposition: attachment; filename=Quartalsbericht-Z_rich.csv; filename*=UTF-8''Quartalsbericht-Z%C3%BCrich.csv
access-control-expose-headers: Content-Disposition
```

CORS - `api/Program.cs`:
```csharp
builder.Services.AddCors(o => o.AddPolicy("spa", p => p
    .WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()
    .WithExposedHeaders("Content-Disposition")));
```
Only CORS-safelisted response headers (Cache-Control, Content-Language, Content-Length, Content-Type, Expires,
Last-Modified, Pragma) are visible to cross-origin JS by default. Without `WithExposedHeaders`,
`event.headers.get('Content-Disposition')` returns `null` and you silently fall back to a generic name.

## Angular - `web/src/app/features/downloads/download.service.ts`

```ts
download(url: string, fallbackName = 'download'): Observable<DownloadEvent> {
  return this.http.get(url, { responseType: 'blob', observe: 'events', reportProgress: true }).pipe(
    map((event: HttpEvent<Blob>): DownloadEvent | null => {
      switch (event.type) {
        case HttpEventType.DownloadProgress: {
          const total = event.total;           // undefined without Content-Length (chunked)
          return { state: 'progress', loaded: event.loaded, total,
                   percent: total ? Math.round((100 * event.loaded) / total) : undefined };
        }
        case HttpEventType.Response:
          return { state: 'done', blob: event.body as Blob,
                   filename: parseContentDispositionFilename(event.headers.get('Content-Disposition')) ?? fallbackName };
        default:
          return null;                         // Sent, ResponseHeader, ...
      }
    }),
    filter((e): e is DownloadEvent => e !== null),
    catchError(err => from(problemFromError(err)).pipe(
      switchMap(({ problem, status }) => throwError(() => new DownloadError(problem, status))))),
  );
}
```

File name parsing (RFC 6266 precedence: `filename*` > quoted `filename` > bare `filename`):
```ts
export function parseContentDispositionFilename(header: string | null | undefined): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*([^';]*)'[^']*'([^;]+)/i.exec(header);
  if (star) { try { return decodeURIComponent(star[2].trim().replace(/^"(.*)"$/, '$1')); } catch { /* fall through */ } }
  const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/i.exec(header);
  if (quoted) return quoted[1].replace(/\\(.)/g, '$1');
  const bare = /filename\s*=\s*([^;]+)/i.exec(header);
  if (bare) return bare[1].trim();
  return null;
}
```

Error blob -> ProblemDetails:
```ts
export async function problemFromError(err: unknown) {
  if (err instanceof HttpErrorResponse && err.error instanceof Blob) {
    const text = await err.error.text();
    try { return { problem: JSON.parse(text) as ProblemDetails, status: err.status }; }
    catch { return { problem: { title: text || err.statusText || 'Download failed', status: err.status }, status: err.status }; }
  }
  ...
}
```

Saving and cleaning up:
```ts
saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = this.document.createElement('a');
  a.href = url; a.download = filename; a.style.display = 'none';
  this.document.body.appendChild(a);   // Firefox needs it in the DOM
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);  // revoke on next tick, or the blob leaks until page unload
}
```

The component (`web/src/app/features/downloads/downloads.component.ts`) binds `percent` to a `<progress>`, shows
`savedAs`, shows `err.problem.title/detail` for failures, and supports **cancel** - unsubscribing aborts the XHR.

## Pitfalls

- **`Content-Disposition` is `null`** -> forgot `WithExposedHeaders`. Same for custom headers like `X-Total-Count`.
- **`total` is undefined** -> no `Content-Length` (chunked/streamed or compressed responses). Show an indeterminate bar.
- **Progress with gzip**: `loaded` counts decoded bytes but `Content-Length` is compressed size -> >100%. Clamp or disable compression for downloads.
- **Error body is a Blob**: `err.error.title` is `undefined` until you parse the blob. Easy to miss in reviews.
- **Memory**: `createObjectURL` keeps the blob alive until `revokeObjectURL` or page unload.
- **`observe: 'events'` without `reportProgress: true`** gives you Sent/Response only - no progress events.
- **Encoding**: `filename*=UTF-8''` is percent-encoded UTF-8; `decodeURIComponent` throws on malformed input - catch it.
- **Interceptors still apply**: the 401 -> refresh -> retry path works for blob requests too; a 403 would redirect
  (which is usually right for downloads as well).
- **Safari/iOS** may open the blob in a new tab instead of downloading for some MIME types.

## Interview Q&A

**Q1. Why can't my Angular code read `Content-Disposition`?**
CORS. Cross-origin responses only expose safelisted headers to JS. The server must send
`Access-Control-Expose-Headers: Content-Disposition` (`.WithExposedHeaders(...)` in ASP.NET Core). Same-origin
(dev-server proxy) hides the problem in development and it then breaks in production - a classic.

**Q2. How do you show download progress?**
`observe: 'events'` + `reportProgress: true`, then handle `HttpEventType.DownloadProgress` (`loaded`, `total`). `total`
requires a `Content-Length` header. The final `HttpEventType.Response` carries the Blob and headers.

**Q3. The API returned a JSON error but my code got a Blob. How do you read the message?**
With `responseType: 'blob'`, Angular doesn't know the error is JSON. Read `await (err.error as Blob).text()` and
`JSON.parse` it (fall back to the raw text). Alternatively use `responseType: 'arraybuffer'` + `TextDecoder`. Wrap it in
a typed error (`DownloadError`) so components don't need to know.

**Q4. What's `filename*` and why both?**
RFC 6266/5987: `filename*=UTF-8''<percent-encoded>` carries non-ASCII names; `filename=` is an ASCII fallback for old
clients. When both are present, clients must prefer `filename*`. ASP.NET's `Results.File(..., fileDownloadName)` emits both.

**Q5. Why not just `window.open(url)`?**
It can't send the `Authorization` header, so a Bearer-protected endpoint returns 401. Options: cookie auth, a one-time
signed URL, or fetch-as-blob (POC).

**Q6. How do you avoid memory leaks with object URLs?**
`URL.revokeObjectURL(url)` after the click (next tick), and unsubscribe/abort in `ngOnDestroy` for in-flight downloads.

## Tests

- `web/src/app/features/downloads/download.service.spec.ts` - `filename*` precedence, lowercase charset + language tag,
  quoted with `;` and escaped quotes, bare, malformed `filename*` fallback, null; blob -> ProblemDetails (JSON and
  non-JSON); progress events with/without `total`; done event with parsed name; error Blob -> `DownloadError`;
  `saveBlob` creates/clicks/removes the anchor and revokes the URL on the next tick.
- `api.Tests/FileAndValidationTests.cs` - 401 without token; `Content-Disposition` with `filename*=UTF-8''`,
  `Content-Length`, `Access-Control-Expose-Headers`; `/files/broken` returns `application/problem+json`.
