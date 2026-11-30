import { NgFor } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

export interface NavLink {
  path: string;
  label: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NgFor, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header>
      <h1>Angular 16 Fundamentals POC</h1>
      <nav>
        <a *ngFor="let l of links" [routerLink]="l.path" routerLinkActive="active">{{ l.label }}</a>
      </nav>
    </header>
    <main>
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    header { border-bottom: 1px solid #ccc; margin-bottom: 1rem; }
    nav a { margin-right: 1rem; }
    nav a.active { font-weight: bold; }
  `],
})
export class AppComponent {
  readonly links: NavLink[] = [
    { path: '/fundamentals', label: '1. Fundamentals' },
    { path: '/signals', label: '2. Signals' },
    { path: '/change-detection', label: '3. Change Detection' },
    { path: '/forms', label: '4. Forms' },
    { path: '/rxjs', label: '5. RxJS' },
  ];
}
