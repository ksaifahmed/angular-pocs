import { Routes } from '@angular/router';
import { RouterDemo, UserDetail } from './router-demo';

export const ROUTER_DEMO_ROUTES: Routes = [
  {
    path: '',
    component: RouterDemo,
    children: [
      { path: 'users/:id', component: UserDetail },
      // What the browser shows for the "masked" link; deep-linking it lands on user 2.
      { path: 'me', redirectTo: 'users/2' },
    ],
  },
];
