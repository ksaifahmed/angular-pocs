import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'signal-forms' },
  {
    path: 'signal-forms',
    title: 'Signal Forms',
    loadComponent: () => import('./features/signal-forms/registration-form').then((m) => m.RegistrationForm),
  },
  {
    path: 'aria',
    title: 'Angular Aria',
    loadComponent: () => import('./features/aria/aria-demo').then((m) => m.AriaDemo),
  },
  {
    path: 'resources',
    title: 'Resources',
    loadComponent: () => import('./features/resources/resources-demo').then((m) => m.ResourcesDemo),
  },
  {
    path: 'onpush',
    title: 'OnPush default',
    loadComponent: () => import('./features/onpush/onpush-demo').then((m) => m.OnPushDemo),
  },
  {
    path: 'service',
    title: '@Service()',
    loadComponent: () => import('./features/service/service-demo').then((m) => m.ServiceDemo),
  },
  {
    path: 'router',
    title: 'Router',
    loadChildren: () => import('./features/router/router.routes').then((m) => m.ROUTER_DEMO_ROUTES),
  },
  {
    path: 'template-syntax',
    title: 'Template syntax',
    loadComponent: () => import('./features/template-syntax/template-syntax-demo').then((m) => m.TemplateSyntaxDemo),
  },
  {
    path: 'async-di',
    title: 'injectAsync & debounced',
    loadComponent: () => import('./features/async-di/async-di-demo').then((m) => m.AsyncDiDemo),
  },
  { path: '**', redirectTo: 'signal-forms' },
];
