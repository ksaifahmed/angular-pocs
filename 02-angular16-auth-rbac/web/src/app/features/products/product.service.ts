import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/config';

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);

  list(sort?: string | null): Observable<Product[]> {
    const params = sort ? new HttpParams().set('sort', sort) : undefined;
    return this.http.get<Product[]>(`${this.api}/api/products`, { params });
  }

  getById(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.api}/api/products/${id}`);
  }
}
