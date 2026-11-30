import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { AsyncPipe, JsonPipe, NgFor } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Routes } from '@angular/router';
import { API_BASE_URL } from '../../core/config';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <h2>Admin area <small>(loadChildren + canMatch: Admin)</small></h2>
    <p class="hint">This chunk is only downloaded if roleMatchGuard allows it. Check the Network tab as carol.</p>
    <nav class="subnav">
      <a routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Overview</a>
      <a routerLink="users" routerLinkActive="active">Users</a>
    </nav>
    <router-outlet />
  `,
})
export class AdminShellComponent {}

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [AsyncPipe, JsonPipe],
  template: `<h3>Stats from GET /api/admin/stats</h3><pre>{{ stats$ | async | json }}</pre>`,
})
export class AdminOverviewComponent {
  stats$ = inject(HttpClient).get(`${inject(API_BASE_URL)}/api/admin/stats`);
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [NgFor],
  template: `
    <h3>Demo users</h3>
    <ul><li *ngFor="let u of users">{{ u }}</li></ul>
  `,
})
export class AdminUsersComponent {
  users = ['alice - Admin (dept it)', 'bob - Manager (dept finance)', 'carol - User (dept sales)'];
}

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminShellComponent,
    children: [
      { path: '', component: AdminOverviewComponent, title: 'Admin' },
      { path: 'users', component: AdminUsersComponent, title: 'Admin - users' },
    ],
  },
];
