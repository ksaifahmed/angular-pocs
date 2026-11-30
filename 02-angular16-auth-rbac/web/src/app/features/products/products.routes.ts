import { Routes } from '@angular/router';
import { ProductsShellComponent } from './products-shell.component';
import { ProductListComponent } from './product-list.component';
import { ProductDetailComponent } from './product-detail.component';
import { productResolver } from './product.resolver';

/** Lazy-loaded via loadChildren in app.routes.ts. A parent "shell" with child routes rendered in its <router-outlet>. */
export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    component: ProductsShellComponent,
    children: [
      { path: '', component: ProductListComponent, title: 'Products' },
      {
        path: ':id',
        component: ProductDetailComponent,
        resolve: { product: productResolver },
        title: 'Product details',
      },
    ],
  },
];
