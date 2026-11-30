import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HeavyWidget } from './heavy-widget';

/**
 * Incremental hydration (v19 developer preview, stable in v20).
 * Requires SSR/prerender + provideClientHydration(withIncrementalHydration()).
 *
 * - `on ...` triggers apply to client-side rendering (CSR navigation / no SSR content).
 * - `hydrate on ...` triggers apply when the block was server rendered: the HTML is shown
 *   immediately (dehydrated) and the JS chunk is fetched + hydrated when the trigger fires.
 * - Events on dehydrated content are captured and replayed after hydration (event replay).
 */
@Component({
  selector: 'app-hydration-demo',
  imports: [HeavyWidget],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>Incremental hydration with &#64;defer</h2>
      <p>View the page source of <code>/hydration</code> (prerendered) to see the server HTML.</p>

      @defer (on viewport; hydrate on interaction) {
        <app-heavy-widget title="hydrate on interaction" />
      } @placeholder {
        <p data-testid="placeholder">placeholder (only used for client-side rendering)</p>
      }

      @defer (on idle; hydrate on viewport) {
        <app-heavy-widget title="hydrate on viewport" />
      } @placeholder {
        <p>placeholder</p>
      }

      @defer (on idle; hydrate on timer(3s)) {
        <app-heavy-widget title="hydrate on timer(3s)" />
      } @placeholder {
        <p>placeholder</p>
      }

      @defer (hydrate never) {
        <div class="card">Static footer - server HTML is kept, never hydrated (no JS shipped).</div>
      }
    </section>
  `,
})
export class HydrationDemo {}
