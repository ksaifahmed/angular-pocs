import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { q, qq } from '../testing/dom';

describe('App shell (zoneless by default — v21)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('runs without zone.js', () => {
    expect((globalThis as { Zone?: unknown }).Zone).toBeUndefined();
  });

  it('renders the title and one nav link per feature group', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(q(fixture, 'h1').textContent).toContain('Angular 21 & 22');
    expect(qq(fixture, 'nav a').length).toBe(8);
  });

  it('updates the view after a signal change with await fixture.whenStable() (no detectChanges needed)', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const btn = q(fixture, '.zoneless-btn');
    expect(btn.textContent).toContain('clicked 0');
    btn.click();
    await fixture.whenStable();
    expect(btn.textContent).toContain('clicked 1');
  });
});
