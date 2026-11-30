import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpEventType, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DownloadError, DownloadEvent, DownloadService, parseContentDispositionFilename, problemFromError } from './download.service';
import { API } from '../../testing/test-helpers';

describe('parseContentDispositionFilename', () => {
  it('prefers filename* (RFC 5987 UTF-8) over the ASCII fallback', () => {
    const header = "attachment; filename=Quartalsbericht-Z_rich.csv; filename*=UTF-8''Quartalsbericht-Z%C3%BCrich.csv";
    expect(parseContentDispositionFilename(header)).toBe('Quartalsbericht-Zürich.csv');
  });

  it('handles filename* first / lowercase charset / spaces', () => {
    expect(parseContentDispositionFilename("attachment;filename*=utf-8'en'na%C3%AFve%20file.txt; filename=\"naive file.txt\"")).toBe(
      'naïve file.txt',
    );
  });

  it('parses quoted filenames with ; and escaped quotes', () => {
    expect(parseContentDispositionFilename('attachment; filename="report; Q3 \\"final\\".pdf"')).toBe('report; Q3 "final".pdf');
  });

  it('parses bare filenames', () => {
    expect(parseContentDispositionFilename('attachment; filename=report.csv')).toBe('report.csv');
  });

  it('falls back to filename when filename* is malformed', () => {
    expect(parseContentDispositionFilename("attachment; filename=\"ok.csv\"; filename*=UTF-8''%E0%A4%A")).toBe('ok.csv');
  });

  it('returns null when there is no header / no filename', () => {
    expect(parseContentDispositionFilename(null)).toBeNull();
    expect(parseContentDispositionFilename('inline')).toBeNull();
  });
});

describe('problemFromError', () => {
  it('parses ProblemDetails JSON out of an error Blob', async () => {
    const blob = new Blob([JSON.stringify({ title: 'Report not available', status: 404, reportId: 'x' })], {
      type: 'application/problem+json',
    });
    const err = new HttpErrorResponse({ error: blob, status: 404 });
    const { problem, status } = await problemFromError(err);
    expect(status).toBe(404);
    expect(problem.title).toBe('Report not available');
    expect(problem['reportId']).toBe('x');
  });

  it('uses the text when the error blob is not JSON', async () => {
    const err = new HttpErrorResponse({ error: new Blob(['Bad gateway']), status: 502 });
    expect((await problemFromError(err)).problem.title).toBe('Bad gateway');
  });
});

describe('DownloadService', () => {
  let service: DownloadService;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DownloadService);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => ctrl.verify());

  it('requests a blob with progress events and emits progress + done with the parsed filename', () => {
    const events: DownloadEvent[] = [];
    let completed = false;
    service.download(`${API}/files/report`, 'fallback.csv').subscribe({ next: e => events.push(e), complete: () => (completed = true) });

    const req = ctrl.expectOne(`${API}/files/report`);
    expect(req.request.responseType).toBe('blob');
    expect(req.request.reportProgress).toBeTrue();

    req.event({ type: HttpEventType.DownloadProgress, loaded: 50, total: 200 });
    req.event({ type: HttpEventType.DownloadProgress, loaded: 200, total: 200 });
    const blob = new Blob(['id,region\n1,Zürich\n'], { type: 'text/csv' });
    req.flush(blob, {
      headers: new HttpHeaders({
        'Content-Disposition': "attachment; filename=Quartalsbericht-Z_rich.csv; filename*=UTF-8''Quartalsbericht-Z%C3%BCrich.csv",
      }),
    });

    expect(events[0]).toEqual({ state: 'progress', loaded: 50, total: 200, percent: 25 });
    expect(events[1]).toEqual({ state: 'progress', loaded: 200, total: 200, percent: 100 });
    const done = events[2];
    expect(done.state).toBe('done');
    if (done.state === 'done') {
      expect(done.filename).toBe('Quartalsbericht-Zürich.csv');
      expect(done.blob).toBe(blob);
    }
    expect(completed).toBeTrue();
  });

  it('reports undefined percent when total is unknown, and uses the fallback filename without header', () => {
    const events: DownloadEvent[] = [];
    service.download(`${API}/files/report`, 'fallback.csv').subscribe(e => events.push(e));
    const req = ctrl.expectOne(`${API}/files/report`);
    req.event({ type: HttpEventType.DownloadProgress, loaded: 10 });
    req.flush(new Blob(['x']));
    expect(events[0]).toEqual({ state: 'progress', loaded: 10, total: undefined, percent: undefined });
    expect(events[1].state === 'done' && events[1].filename).toBe('fallback.csv');
  });

  it('turns a ProblemDetails error body (delivered as Blob) into a DownloadError', async () => {
    const result = new Promise<DownloadError>((resolve, reject) =>
      service.download(`${API}/files/broken`).subscribe({ next: () => reject('no value expected'), error: resolve }),
    );
    const problem = { title: 'Report not available', detail: 'not generated yet', status: 404 };
    ctrl
      .expectOne(`${API}/files/broken`)
      .flush(new Blob([JSON.stringify(problem)], { type: 'application/problem+json' }), { status: 404, statusText: 'Not Found' });

    const err = await result;
    expect(err).toBeInstanceOf(DownloadError);
    expect(err.status).toBe(404);
    expect(err.problem.title).toBe('Report not available');
    expect(err.problem.detail).toBe('not generated yet');
  });

  it('saveBlob creates an object URL, clicks an <a download> and revokes the URL afterwards', async () => {
    const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:fake-url');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const clicks: HTMLAnchorElement[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      clicks.push(this);
    });

    const blob = new Blob(['data']);
    service.saveBlob(blob, 'Zürich.csv');

    expect(create).toHaveBeenCalledWith(blob);
    expect(clicks.length).toBe(1);
    expect(clicks[0].download).toBe('Zürich.csv');
    expect(clicks[0].href).toBe('blob:fake-url');
    expect(clicks[0].isConnected).toBeFalse(); // removed from the DOM again
    expect(revoke).not.toHaveBeenCalled(); // deferred to next tick
    await new Promise(r => setTimeout(r, 0));
    expect(revoke).toHaveBeenCalledWith('blob:fake-url');
  });
});
