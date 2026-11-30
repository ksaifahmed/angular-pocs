import { DecimalPipe, NgIf } from '@angular/common';
import { Component, OnDestroy, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { API_BASE_URL } from '../../core/config';
import { DownloadError, DownloadService } from './download.service';

@Component({
  selector: 'app-downloads',
  standalone: true,
  imports: [NgIf, DecimalPipe],
  template: `
    <h2>File download</h2>
    <p class="hint">
      responseType 'blob' + observe 'events' + reportProgress; file name from Content-Disposition
      (exposed via CORS); ProblemDetails parsed back out of the error Blob.
    </p>
    <div class="row">
      <button (click)="start('/files/report?format=csv&rows=60000', 'report.csv')" [disabled]="busy">Download CSV (~3 MB)</button>
      <button (click)="start('/files/report?format=txt', 'report.txt')" [disabled]="busy">Download TXT</button>
      <button (click)="start('/files/broken', 'broken.bin')" [disabled]="busy">Download broken file</button>
      <button (click)="cancel()" [disabled]="!busy">Cancel</button>
    </div>
    <div *ngIf="busy || percent !== undefined" class="progress">
      <progress max="100" [value]="percent ?? 0"></progress>
      <span>{{ loaded | number }} bytes {{ percent !== undefined ? '(' + percent + '%)' : '' }}</span>
    </div>
    <p *ngIf="savedAs" class="ok">Saved as <code>{{ savedAs }}</code></p>
    <p *ngIf="error" class="error">{{ error }}</p>
  `,
})
export class DownloadsComponent implements OnDestroy {
  private readonly downloads = inject(DownloadService);
  private readonly api = inject(API_BASE_URL);
  private sub?: Subscription;

  busy = false;
  loaded = 0;
  percent?: number;
  savedAs?: string;
  error?: string;

  start(path: string, fallback: string): void {
    this.busy = true;
    this.loaded = 0;
    this.percent = undefined;
    this.savedAs = this.error = undefined;
    this.sub = this.downloads.downloadAndSave(this.api + path, fallback).subscribe({
      next: e => {
        if (e.state === 'progress') {
          this.loaded = e.loaded;
          this.percent = e.percent;
        } else {
          this.savedAs = e.filename;
          this.percent = 100;
        }
      },
      error: (err: unknown) => {
        this.busy = false;
        this.error =
          err instanceof DownloadError
            ? `${err.status}: ${err.problem.title}${err.problem.detail ? ' - ' + err.problem.detail : ''}`
            : String(err);
      },
      complete: () => (this.busy = false),
    });
  }

  /** Unsubscribing aborts the underlying XHR. */
  cancel(): void {
    this.sub?.unsubscribe();
    this.busy = false;
    this.error = 'Cancelled';
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
