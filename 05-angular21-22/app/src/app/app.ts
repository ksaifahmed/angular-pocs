import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  path: string;
  label: string;
  version: 'v21' | 'v22' | 'v21/v22';
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  // No changeDetection property: in v22 that means OnPush. Signals keep the shell up to date.
})
export class App {
  protected readonly title = signal('Angular 21 & 22 — what\'s new');
  protected readonly clicks = signal(0);
  protected readonly nav: NavItem[] = [
    { path: '/signal-forms', label: 'Signal Forms', version: 'v21/v22' },
    { path: '/aria', label: 'Angular Aria', version: 'v21/v22' },
    { path: '/resources', label: 'Resources / httpResource', version: 'v22' },
    { path: '/onpush', label: 'OnPush by default', version: 'v22' },
    { path: '/service', label: '@Service()', version: 'v22' },
    { path: '/router', label: 'Router: browserUrl / isActive', version: 'v21/v22' },
    { path: '/template-syntax', label: 'Template syntax', version: 'v21/v22' },
    { path: '/async-di', label: 'injectAsync / debounced', version: 'v22' },
  ];
}
