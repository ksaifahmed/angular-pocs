import { Routes } from '@angular/router';

// Every topic is lazy loaded with loadComponent (standalone API).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'fundamentals' },
  {
    path: 'fundamentals',
    loadComponent: () =>
      import('./fundamentals/fundamentals-page.component').then((m) => m.FundamentalsPageComponent),
  },
  {
    path: 'signals',
    loadComponent: () => import('./signals/signals-page.component').then((m) => m.SignalsPageComponent),
  },
  {
    path: 'change-detection',
    loadComponent: () =>
      import('./change-detection/change-detection-page.component').then((m) => m.ChangeDetectionPageComponent),
  },
  {
    path: 'forms',
    loadComponent: () => import('./forms/forms-page.component').then((m) => m.FormsPageComponent),
  },
  {
    path: 'rxjs',
    loadComponent: () => import('./rxjs/rxjs-page.component').then((m) => m.RxjsPageComponent),
  },
  { path: '**', redirectTo: 'fundamentals' },
];
