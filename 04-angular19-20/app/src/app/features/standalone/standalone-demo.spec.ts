import { provideZonelessChangeDetection, reflectComponentType } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { StandaloneDemo } from './standalone-demo';
import { LegacyBadge } from './legacy-badge.module';
import { Highlight } from './highlight';

describe('Standalone default (v19) + host bindings', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('components are standalone without declaring standalone: true', () => {
    expect(reflectComponentType(StandaloneDemo)!.isStandalone).toBeTrue();
    expect(reflectComponentType(LegacyBadge)!.isStandalone).toBeFalse(); // explicit standalone: false
  });

  it('renders an NgModule-declared component inside a standalone component', async () => {
    const fixture = TestBed.createComponent(StandaloneDemo);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-testid=legacy-badge]').textContent).toBe(
      'declared in LegacyBadgeModule',
    );
  });

  it('host bindings declared in `host` metadata react to the input', async () => {
    const fixture = TestBed.createComponent(StandaloneDemo);
    await fixture.whenStable();
    const btn = fixture.nativeElement.querySelector('[data-testid=hl]') as HTMLButtonElement;
    expect(btn.classList).not.toContain('highlighted');
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    btn.click();
    await fixture.whenStable();
    expect(btn.classList).toContain('highlighted');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.debugElement.query(By.directive(Highlight)).injector.get(Highlight).clicks).toBe(1);
  });
});
