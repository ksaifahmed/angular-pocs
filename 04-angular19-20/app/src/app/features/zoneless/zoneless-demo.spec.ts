import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ZonelessDemo } from './zoneless-demo';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Zoneless change detection (provideZonelessChangeDetection, v20)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function text(el: HTMLElement, id: string) {
    return el.querySelector(`[data-testid=${id}]`)!.textContent!.trim();
  }

  it('runs without zone.js loaded at all', async () => {
    const fixture = TestBed.createComponent(ZonelessDemo);
    await fixture.whenStable();
    expect(text(fixture.nativeElement, 'zone')).toBe('false');
  });

  it('updates the view after a DOM event + signal write (no detectChanges call)', async () => {
    const fixture = TestBed.createComponent(ZonelessDemo);
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    button.click();
    button.click();
    await fixture.whenStable();

    expect(text(fixture.nativeElement, 'count')).toBe('2');
  });

  it('updates the view when a signal is written from setTimeout', async () => {
    const fixture = TestBed.createComponent(ZonelessDemo);
    await fixture.whenStable();

    fixture.componentInstance.startSignalTimer(5);
    await wait(20);
    await fixture.whenStable();

    expect(text(fixture.nativeElement, 'timer-signal')).toBe('done');
  });

  it('does NOT update for a plain field mutated in setTimeout until markForCheck()', async () => {
    const fixture = TestBed.createComponent(ZonelessDemo);
    await fixture.whenStable();

    fixture.componentInstance.startPlainTimer(5);
    await wait(20);
    await fixture.whenStable();
    expect(fixture.componentInstance.timerPlain).toBe('done');
    expect(text(fixture.nativeElement, 'timer-plain')).toBe('idle'); // stale view: nothing notified Angular

    fixture.componentInstance.refresh(); // markForCheck() schedules change detection
    await fixture.whenStable();
    expect(text(fixture.nativeElement, 'timer-plain')).toBe('done');
  });
});
