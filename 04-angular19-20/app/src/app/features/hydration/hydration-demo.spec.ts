import { provideZonelessChangeDetection } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideClientHydration, withIncrementalHydration } from '@angular/platform-browser';
import { HydrationDemo } from './hydration-demo';

/**
 * Real incremental hydration needs server-rendered HTML + a browser bootstrapping with
 * withIncrementalHydration(); that is verified by the prerendered build output (see VALIDATION.md),
 * not by unit tests. Here we verify the client-side (CSR) behaviour of the same @defer blocks.
 */
describe('@defer blocks used for incremental hydration (CSR behaviour)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        // Same hydration config as the app. It silences NG0508 ("hydrate triggers but incremental
        // hydration not enabled"), but Angular then logs NG0505 ("no serialized information present
        // in the server response") because a unit test has no SSR state. That warning is expected here:
        // the blocks simply render client-side.
        provideClientHydration(withIncrementalHydration()),
      ],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
  });

  it('shows placeholders first and renders the widget when the block completes', async () => {
    const fixture = TestBed.createComponent(HydrationDemo);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const blocks = await fixture.getDeferBlocks();
    expect(blocks.length).toBe(4);
    expect(el.querySelector('[data-testid=placeholder]')).not.toBeNull();
    expect(el.querySelector('app-heavy-widget')).toBeNull();

    await blocks[0].render(DeferBlockState.Complete);
    expect(el.querySelector('app-heavy-widget')!.textContent).toContain('hydrate on interaction');

    const btn = el.querySelector('app-heavy-widget button') as HTMLButtonElement;
    btn.click();
    await fixture.whenStable();
    expect(btn.textContent).toContain('clicked 1 times');
  });
});
