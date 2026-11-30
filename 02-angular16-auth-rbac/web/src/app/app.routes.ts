import { Routes } from '@angular/router';
import { anonymousOnlyGuard, authGuard, roleGuard, roleMatchGuard, unsavedChangesGuard } from './core/auth/auth.guards';
import { HomeComponent } from './features/pages/home.component';

const pages = () => import('./features/pages/pages');

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', component: HomeComponent, title: 'Home' }, // eager

  // ---------- public ----------
  {
    path: 'login',
    canActivate: [anonymousOnlyGuard],
    loadComponent: () => pages().then(m => m.LoginComponent),
    title: 'Login',
  },
  {
    path: 'products',
    loadChildren: () => import('./features/products/products.routes').then(m => m.PRODUCT_ROUTES),
  },

  // ---------- authenticated only ----------
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => pages().then(m => m.DashboardComponent),
    title: 'Dashboard',
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
    title: 'Profile',
  },
  {
    path: 'downloads',
    canActivate: [authGuard],
    loadComponent: () => import('./features/downloads/downloads.component').then(m => m.DownloadsComponent),
    title: 'Downloads',
  },
  {
    path: 'security-demo',
    canActivate: [authGuard],
    loadComponent: () => pages().then(m => m.SecurityDemoComponent),
    title: 'Security demo',
  },

  // ---------- role restricted ----------
  {
    path: 'reports',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Manager', 'Admin'] },
    loadComponent: () => pages().then(m => m.ReportsComponent),
    title: 'Reports',
  },
  {
    path: 'admin',
    canMatch: [roleMatchGuard], // evaluated before the lazy chunk is fetched
    data: { roles: ['Admin'] },
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES),
  },

  // ---------- errors ----------
  { path: 'access-denied', loadComponent: () => pages().then(m => m.AccessDeniedComponent), title: 'Access denied' },
  { path: '**', loadComponent: () => pages().then(m => m.NotFoundComponent), title: 'Not found' },
];
