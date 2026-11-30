import { AsyncPipe, CurrencyPipe, NgFor, NgIf } from '@angular/common';
import { Component, Input, OnChanges, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Product, ProductService } from './product.service';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [NgFor, NgIf, AsyncPipe, CurrencyPipe, RouterLink],
  template: `
    <p class="hint">
      Query params bound to inputs: <code>sort = {{ sort ?? '(none)' }}</code>
      <span *ngIf="missing" class="error"> - product "{{ missing }}" was not found (resolver redirected here)</span>
    </p>
    <table *ngIf="products$ | async as products">
      <tr *ngFor="let p of products">
        <td><a [routerLink]="['./', p.id]" [queryParams]="{ tab: 'specs' }">{{ p.name }}</a></td>
        <td>{{ p.category }}</td>
        <td>{{ p.price | currency: 'EUR' }}</td>
      </tr>
    </table>
  `,
})
export class ProductListComponent implements OnChanges {
  private readonly service = inject(ProductService);

  /** ?sort=... — bound by withComponentInputBinding(). Component is REUSED when only query params change,
   *  so react in ngOnChanges (not ngOnInit). */
  @Input() sort?: string;
  /** ?missing=... set by productResolver on 404 */
  @Input() missing?: string;

  products$!: Observable<Product[]>;

  ngOnChanges(): void {
    this.products$ = this.service.list(this.sort);
  }
}
