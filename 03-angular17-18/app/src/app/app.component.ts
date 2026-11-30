import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Standalone is the default for `ng new` since v17 (no NgModule anywhere in this app). */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  readonly links = [
    { path: '/control-flow', label: 'Control flow', version: 'v17' },
    { path: '/defer', label: '@defer', version: 'v17' },
    { path: '/signals', label: 'Signal inputs / model / output / queries', version: 'v17.1–17.3' },
    { path: '/zoneless', label: 'Zoneless', version: 'v18' },
    { path: '/v18-misc', label: 'v18 misc (fallback, form events, @let)', version: 'v18' },
    { path: '/old-signals', label: 'redirectTo fn → /signals', version: 'v18' },
  ];
}
