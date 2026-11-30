import { CurrencyPipe, NgIf } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from './product.service';

/**
 * No ActivatedRoute injection needed: withComponentInputBinding() (Angular 16) binds
 *   path params (:id), query params (?tab=), route data and resolver results (product)
 * to @Input()s with the same name.
 */
@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [NgIf, CurrencyPipe, RouterLink],
  template: `
    <article *ngIf="product">
      <h3>#{{ id }} {{ product.name }}</h3>
      <nav class="subnav">
        <a [routerLink]="[]" [queryParams]="{ tab: 'overview' }" [class.active]="activeTab === 'overview'">Overview</a>
        <a [routerLink]="[]" [queryParams]="{ tab: 'specs' }" [class.active]="activeTab === 'specs'">Specs</a>
      </nav>
      <p *ngIf="activeTab === 'overview'" class="tab-overview">{{ product.description }}</p>
      <dl *ngIf="activeTab === 'specs'" class="tab-specs">
        <dt>Category</dt><dd>{{ product.category }}</dd>
        <dt>Price</dt><dd>{{ product.price | currency: 'EUR' }}</dd>
      </dl>
      <a routerLink="..">Back to list</a>
    </article>
  `,
})
export class ProductDetailComponent {
  /** from the path param :id (always a string!) */
  @Input() id!: string;
  /** from resolve: { product: productResolver } */
  @Input() product!: Product;
  /** from ?tab= ; undefined when absent (input binding sets missing params to undefined) */
  @Input() tab?: string;

  get activeTab(): string {
    return this.tab ?? 'overview';
  }
}
