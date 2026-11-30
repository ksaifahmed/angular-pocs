import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';

/**
 * v18: `redirectTo` can be a FUNCTION. It receives a subset of the ActivatedRouteSnapshot
 * (params, queryParams, url, fragment, data, outlet, title, routeConfig) and returns a string or UrlTree.
 * It runs in an injection context, so `inject()` works.
 */
export const legacySignalsRedirect = ({ queryParams }: { queryParams: Record<string, string> }) => {
  const router = inject(Router);
  // keep the user's tab selection, translate legacy names
  const tab = queryParams['tab'] === 'queries' ? 'queries' : 'inputs';
  return router.createUrlTree(['/signals'], { queryParams: { tab } });
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'control-flow' },
  {
    path: 'control-flow',
    title: 'Control flow',
    loadComponent: () => import('./features/control-flow/control-flow.component').then((m) => m.ControlFlowComponent),
  },
  {
    path: 'defer',
    title: '@defer',
    loadComponent: () => import('./features/defer/defer-demo.component').then((m) => m.DeferDemoComponent),
  },
  {
    path: 'signals',
    title: 'Signal APIs',
    loadComponent: () => import('./features/signals/signals-demo.component').then((m) => m.SignalsDemoComponent),
  },
  {
    path: 'zoneless',
    title: 'Zoneless',
    loadComponent: () => import('./features/zoneless/zoneless-demo.component').then((m) => m.ZonelessDemoComponent),
  },
  {
    path: 'v18-misc',
    title: 'v18 misc',
    loadComponent: () => import('./features/v18-misc/v18-misc.component').then((m) => m.V18MiscComponent),
  },
  // v18 redirectTo function
  { path: 'old-signals', redirectTo: legacySignalsRedirect },
  // string redirect with a param, for comparison (works in all versions)
  { path: 'legacy/:feature', redirectTo: '/:feature' },
  // wildcard: function redirect returning a UrlTree that records where the user came from
  {
    path: '**',
    redirectTo: ({ url }) =>
      inject(Router).createUrlTree(['/control-flow'], { queryParams: { from: url.map((s) => s.path).join('/') } }),
  },
];
