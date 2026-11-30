import { linkedSignal, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DOMESTIC, INTERNATIONAL, LinkedSignalDemo } from './linked-signal-demo';

describe('linkedSignal (v19, stable v20)', () => {
  describe('plain API', () => {
    it('shorthand resets to the computation when the source changes, but is writable in between', () => {
      const list = signal(['a', 'b', 'c']);
      const selected = linkedSignal(() => list()[0]);

      expect(selected()).toBe('a');
      selected.set('c'); // manual override
      expect(selected()).toBe('c');

      list.set(['x', 'y']); // source changed -> reset
      expect(selected()).toBe('x');
    });

    it('long form receives the previous source and value', () => {
      const list = signal(['a', 'b', 'c']);
      const calls: Array<{ source: string[]; value: string } | undefined> = [];
      const selected = linkedSignal<string[], string>({
        source: list,
        computation: (src, prev) => {
          calls.push(prev);
          return prev && src.includes(prev.value) ? prev.value : src[0];
        },
      });

      expect(selected()).toBe('a');
      expect(calls[0]).toBeUndefined(); // first run has no previous

      selected.set('b');
      list.set(['b', 'z']);
      expect(selected()).toBe('b'); // kept because still present
      expect(calls[1]).toEqual({ source: ['a', 'b', 'c'], value: 'b' });

      list.set(['q']);
      expect(selected()).toBe('q'); // fell back
    });

    it('supports update() like any WritableSignal and exposes asReadonly()', () => {
      const n = signal(1);
      const doubled = linkedSignal(() => n() * 2);
      doubled.update((v) => v + 1);
      expect(doubled()).toBe(3);
      expect(doubled.asReadonly()()).toBe(3);
      n.set(5);
      expect(doubled()).toBe(10);
    });
  });

  describe('LinkedSignalDemo component', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    });

    it('resets the shorthand selection but keeps the smart one when the region changes', async () => {
      const fixture = TestBed.createComponent(LinkedSignalDemo);
      const cmp = fixture.componentInstance;
      const el: HTMLElement = fixture.nativeElement;
      await fixture.whenStable();

      const express = DOMESTIC.find((o) => o.id === 'exp')!;
      cmp.selectedShorthand.set(express);
      cmp.selectedSmart.set(express);
      await fixture.whenStable();
      expect(el.querySelector('[data-testid=shorthand]')!.textContent).toContain('Express');

      cmp.setRegion('international');
      await fixture.whenStable();

      expect(cmp.selectedShorthand()).toEqual(INTERNATIONAL[0]);
      expect(el.querySelector('[data-testid=shorthand]')!.textContent).toContain('International economy');
      expect(el.querySelector('[data-testid=smart]')!.textContent).toContain('Express');
    });

    it('resets the page to 1 when the query changes', async () => {
      const fixture = TestBed.createComponent(LinkedSignalDemo);
      const cmp = fixture.componentInstance;
      cmp.page.update((p) => p + 2);
      expect(cmp.page()).toBe(3);
      cmp.query.set('ada');
      expect(cmp.page()).toBe(1);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('[data-testid=page]').textContent).toBe('1');
    });
  });
});
