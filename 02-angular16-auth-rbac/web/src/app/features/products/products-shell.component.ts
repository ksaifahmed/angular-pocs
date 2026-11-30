import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-products-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <h2>Products <small>(lazy loaded with loadChildren)</small></h2>
    <nav class="subnav">
      <a routerLink="." [queryParams]="{ sort: 'name' }">By name</a>
      <a routerLink="." [queryParams]="{ sort: 'price' }">Cheapest first</a>
      <a routerLink="." [queryParams]="{ sort: '-price' }">Most expensive first</a>
      <a routerLink="./999">Unknown id (resolver error)</a>
    </nav>
    <router-outlet />
  `,
})
export class ProductsShellComponent {}
