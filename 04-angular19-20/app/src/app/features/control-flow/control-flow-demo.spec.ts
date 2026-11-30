import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ControlFlowDemo } from './control-flow-demo';

describe('Control flow migration (*ngIf/*ngFor/*ngSwitch deprecated in v20)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  const normalize = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

  it('legacy and migrated components render identical content', async () => {
    const fixture = TestBed.createComponent(ControlFlowDemo);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const legacy = el.querySelector('app-legacy-list')!;
    const migrated = el.querySelector('app-migrated-list')!;

    expect(legacy.querySelectorAll('li').length).toBe(3);
    expect(normalize(legacy.textContent)).toBe(normalize(migrated.textContent));
    expect(normalize(migrated.textContent)).toContain('1. Ada Lovelace [admin]');
    expect(normalize(migrated.textContent)).toContain('3. Grace Hopper [other]');
  });

  it('both render the else / @else branch when empty', async () => {
    const fixture = TestBed.createComponent(ControlFlowDemo);
    fixture.componentInstance.toggle();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(normalize(el.querySelector('app-legacy-list')!.textContent)).toBe('No users');
    expect(normalize(el.querySelector('app-migrated-list')!.textContent)).toBe('No users');
  });
});
