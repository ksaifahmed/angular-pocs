import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DestroyRefDemoComponent } from './destroy-ref-demo.component';

describe('DestroyRefDemoComponent (takeUntilDestroyed)', () => {
  it('ticks while alive and stops after destroy (no pending timers left)', fakeAsync(() => {
    const fixture = TestBed.createComponent(DestroyRefDemoComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    tick(3000);
    expect(cmp.ticks).toBe(3);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ticks').textContent).toBe('3');

    fixture.destroy();
    expect(cmp.cleanedUp).toBeTrue();

    tick(5000);
    expect(cmp.ticks).toBe(3); // interval was unsubscribed
    // If the interval were still running, fakeAsync would fail with
    // "1 periodic timer(s) still in the queue".
  }));
});
