import { Routes } from '@angular/router';
import { Home } from './features/home/home';

export interface DemoRoute {
  path: string;
  label: string;
  version: '19' | '20' | '19/20';
}

/** Single source of truth used by the nav (and by app.spec.ts). */
export const DEMOS: DemoRoute[] = [
  { path: 'linked-signal', label: 'linkedSignal', version: '19' },
  { path: 'resource', label: 'resource / rxResource', version: '19' },
  { path: 'http-resource', label: 'httpResource', version: '19/20' },
  { path: 'zoneless', label: 'Zoneless', version: '20' },
  { path: 'hydration', label: 'Incremental hydration', version: '19/20' },
  { path: 'template-syntax', label: 'Template syntax', version: '19/20' },
  { path: 'effects', label: 'effect / afterRenderEffect', version: '19/20' },
  { path: 'control-flow', label: 'Control flow migration', version: '20' },
  { path: 'standalone', label: 'Standalone default', version: '19' },
];

export const routes: Routes = [
  { path: '', component: Home, title: 'Angular 19/20 POC' },
  {
    path: 'linked-signal',
    loadComponent: () =>
      import('./features/linked-signal/linked-signal-demo').then((m) => m.LinkedSignalDemo),
  },
  {
    path: 'resource',
    loadComponent: () => import('./features/resource/resource-demo').then((m) => m.ResourceDemo),
  },
  {
    path: 'http-resource',
    loadComponent: () =>
      import('./features/http-resource/http-resource-demo').then((m) => m.HttpResourceDemo),
  },
  {
    path: 'zoneless',
    loadComponent: () => import('./features/zoneless/zoneless-demo').then((m) => m.ZonelessDemo),
  },
  {
    path: 'hydration',
    loadComponent: () => import('./features/hydration/hydration-demo').then((m) => m.HydrationDemo),
  },
  {
    path: 'template-syntax',
    loadComponent: () =>
      import('./features/template-syntax/template-syntax-demo').then((m) => m.TemplateSyntaxDemo),
  },
  {
    path: 'effects',
    loadComponent: () => import('./features/effects/effects-demo').then((m) => m.EffectsDemo),
  },
  {
    path: 'control-flow',
    loadComponent: () =>
      import('./features/control-flow/control-flow-demo').then((m) => m.ControlFlowDemo),
  },
  {
    path: 'standalone',
    loadComponent: () =>
      import('./features/standalone/standalone-demo').then((m) => m.StandaloneDemo),
  },
  { path: '**', redirectTo: '' },
];
