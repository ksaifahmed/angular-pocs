# 01 - Routing in Angular 16 (standalone)

## What

The Angular Router maps URLs to components. This POC uses the standalone API that became the norm in v15/16:

- `provideRouter(routes, ...features)` in `app.config.ts` instead of `RouterModule.forRoot()`
- **child routes**: a parent "shell" component with its own `<router-outlet>`
- **wildcard** `**` for 404s, `redirectTo` for defaults
- **route params** (`/products/:id`) and **query params** (`?sort=price&tab=specs`)
- **`withComponentInputBinding()`** (new in 16): params, query params, route `data` and resolver results are written
  straight into the component's `@Input()`s
- **lazy loading**: `loadComponent` (one standalone component) and `loadChildren` (a `Routes` array)
- a **resolver** (`ResolveFn`) that prefetches data before activation

## When / why

| Feature | Use it when | Trade-off |
|---|---|---|
| Child routes | Several pages share a layout/sub-nav (products shell, admin shell) | Deeper trees make relative links (`..`, `./`) easier to get wrong |
| `loadComponent` | A single page that not every user visits | One extra HTTP request for the chunk on first visit |
| `loadChildren` | A whole feature area (admin, products) with its own routes | Same; also lets `canMatch` stop the download entirely |
| Input binding | Almost always in new code: no `ActivatedRoute` boilerplate, easy testing (just set inputs) | Name collisions: a query param `id` and a path param `id` fight for the same input (precedence: data > path params > query params... see Q&A) |
| Resolver | The page is useless without the data and you want "all or nothing" navigation | The URL bar/progress waits for the HTTP call; users may think the click did nothing - show a global loading bar. For slow data prefer loading in the component with a skeleton |
| Wildcard | Always, last in the list | Order matters - the router takes the first match |

## The POC route table

`web/src/app/app.routes.ts`

```ts
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', component: HomeComponent, title: 'Home' }, // eager
  { path: 'login', canActivate: [anonymousOnlyGuard], loadComponent: () => pages().then(m => m.LoginComponent) },
  { path: 'products', loadChildren: () => import('./features/products/products.routes').then(m => m.PRODUCT_ROUTES) },
  { path: 'dashboard', canActivate: [authGuard], loadComponent: () => pages().then(m => m.DashboardComponent) },
  { path: 'profile', canActivate: [authGuard], canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent) },
  { path: 'reports', canActivate: [authGuard, roleGuard], data: { roles: ['Manager', 'Admin'] },
    loadComponent: () => pages().then(m => m.ReportsComponent) },
  { path: 'admin', canMatch: [roleMatchGuard], data: { roles: ['Admin'] },
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES) },
  { path: 'access-denied', loadComponent: () => pages().then(m => m.AccessDeniedComponent) },
  { path: '**', loadComponent: () => pages().then(m => m.NotFoundComponent) },
];
```

`web/src/app/app.config.ts`

```ts
provideRouter(routes, withComponentInputBinding()),
```

### Child routes + resolver (lazy `loadChildren`)

`web/src/app/features/products/products.routes.ts`

```ts
export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    component: ProductsShellComponent,            // has its own <router-outlet />
    children: [
      { path: '', component: ProductListComponent, title: 'Products' },
      { path: ':id', component: ProductDetailComponent, resolve: { product: productResolver } },
    ],
  },
];
```

`web/src/app/features/products/product.resolver.ts`

```ts
export const productResolver: ResolveFn<Product> = route => {
  const router = inject(Router); // capture now: injection context is gone inside catchError
  const id = Number(route.paramMap.get('id'));
  return inject(ProductService).getById(id).pipe(
    catchError(() => {
      router.navigate(['/products'], { queryParams: { missing: route.paramMap.get('id') } });
      return EMPTY; // completing without a value cancels the navigation
    }),
  );
};
```

### Binding params, query params and resolved data to inputs

`web/src/app/features/products/product-detail.component.ts`

```ts
export class ProductDetailComponent {
  @Input() id!: string;        // :id path param - ALWAYS a string
  @Input() product!: Product;  // resolve: { product: productResolver }
  @Input() tab?: string;       // ?tab=specs
}
```

`web/src/app/features/products/product-list.component.ts` - the component is **reused** when only the query
string changes, so it reacts in `ngOnChanges`, not `ngOnInit`:

```ts
@Input() sort?: string;
ngOnChanges(): void { this.products$ = this.service.list(this.sort); }
```

The old way, for comparison:

```ts
// before v16
private route = inject(ActivatedRoute);
id$ = this.route.paramMap.pipe(map(p => p.get('id')));
tab$ = this.route.queryParamMap.pipe(map(q => q.get('tab')));
product$ = this.route.data.pipe(map(d => d['product']));
```

## Pitfalls

- **Route order**: `**` must be last; `''` with children needs `pathMatch: 'full'` only for redirects.
- **Path params are strings**: `/products/3` gives `id = '3'`. Convert explicitly (or use `transform` on inputs in v16.1+).
- **Component reuse**: navigating `/products?sort=a` -> `/products?sort=b` does not recreate the component. Code in
  `ngOnInit` runs once; use `ngOnChanges`/setter inputs or observables.
- **Child routes and input binding**: a child only gets its *own* route's params/data by default. Parent params need
  `paramsInheritanceStrategy: 'always'` (`withRouterConfig({ paramsInheritanceStrategy: 'always' })`).
- **Resolvers block navigation**. A failing resolver without `catchError` errors the whole navigation
  (NavigationError). Returning `EMPTY` cancels it. Angular 18 adds `RedirectCommand`; on 16 navigate manually.
- **Lazy files**: `loadComponent` needs a standalone component; `loadChildren` must resolve to `Routes` (or an NgModule).
- **Relative links** inside a lazy shell: `routerLink="."` is the shell's path, `routerLink="./3"` a child,
  `[routerLink]="[]"` keeps the current URL (used for tab switching via query params).

## Interview Q&A

**Q1. What does `withComponentInputBinding()` do and what are its limitations?**
It makes the router set component `@Input()`s from route data, resolver results, path params and query params
(matched by name). It removes `ActivatedRoute` boilerplate and makes components trivially testable. Limits: only the
routed component (not its children) receives them; parent-route params need `paramsInheritanceStrategy: 'always'`;
name clashes are resolved by precedence (in 16: query params are overridden by path params, which are overridden by
data/resolve - so don't reuse names); values are strings unless they come from data/resolvers.

**Q2. `loadComponent` vs `loadChildren`?**
`loadComponent` lazy-loads one standalone component for one route. `loadChildren` lazy-loads a set of routes (a
feature area). Use `loadChildren` when the feature has child routes, its own providers (`providers: []` on the parent
route creates an environment injector), or when you want `canMatch` to block downloading the whole area.

**Q3. Why use a resolver, and when not?**
Use it when the component can't render meaningfully without the data and you want navigation to fail/redirect if the
data is missing (deep link to a deleted product). Avoid it for slow or optional data - the navigation hangs with no
visible feedback. Then load inside the component and show a skeleton.

**Q4. How do you handle 404 for both unknown URLs and unknown entity ids?**
Unknown URL -> `**` wildcard route (NotFoundComponent). Unknown id -> the resolver gets a 404 from the API and redirects
(here: `/products?missing=999`) or to a dedicated not-found page; both are tested in
`web/src/app/app.routes.spec.ts`.

**Q5. How do you test routing in Angular 16?**
`RouterTestingHarness` (since 15.2): `const h = await RouterTestingHarness.create(); const cmp = await h.navigateByUrl('/products/3?tab=specs')`
then assert on the activated component and its inputs. Combine with `HttpTestingController` to flush resolver calls.

**Q6. Navigating from `/products?sort=a` to `/products?sort=b` doesn't reload my data. Why?**
The router reuses the component instance when the route config is the same. `ngOnInit` doesn't rerun. React to input
changes (`ngOnChanges`, setter) or to `ActivatedRoute` observables; or set `onSameUrlNavigation`/a custom
`RouteReuseStrategy` (rarely needed).

## Tests

- `web/src/app/app.routes.spec.ts` - input binding of `:id`, resolved `product`, `?tab`, query param re-binding,
  resolver 404 redirect, wildcard, guard redirects with bound inputs on `/login` and `/access-denied`, lazy admin child route.
