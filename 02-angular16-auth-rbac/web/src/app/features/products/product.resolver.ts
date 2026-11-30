import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { EMPTY, catchError } from 'rxjs';
import { Product, ProductService } from './product.service';

/**
 * Prefetches the product BEFORE the detail component is activated, so the component never renders
 * a half-loaded state. With withComponentInputBinding() the result arrives as @Input() product.
 *
 * On error we redirect and return EMPTY: a resolver that completes without emitting cancels the navigation.
 * (Angular 16 has no RedirectCommand — that arrived in v18.)
 */
export const productResolver: ResolveFn<Product> = route => {
  const router = inject(Router); // capture now: injection context is gone inside catchError
  const id = Number(route.paramMap.get('id'));
  return inject(ProductService)
    .getById(id)
    .pipe(
      catchError(() => {
        router.navigate(['/products'], { queryParams: { missing: route.paramMap.get('id') } });
        return EMPTY;
      }),
    );
};
