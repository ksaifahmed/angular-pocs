import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Route-level render modes (introduced v19 as developer preview, stable in v20).
 * Each route picks: Prerender (SSG at build time), Server (SSR per request) or Client (CSR only).
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  // the hydration demo must be server-rendered so @defer (hydrate ...) has something to hydrate
  { path: 'hydration', renderMode: RenderMode.Prerender },
  // rendered on every request (data may change)
  { path: 'http-resource', renderMode: RenderMode.Server },
  // browser-only demos (timers, DOM measurement, localStorage)
  { path: 'zoneless', renderMode: RenderMode.Client },
  { path: 'effects', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
