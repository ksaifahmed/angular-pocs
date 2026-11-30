import { TestBed } from '@angular/core/testing';
import { CounterService } from './counter.service';
import { CounterButtonsComponent, CounterDisplayComponent } from './counter-siblings.component';
import { Component } from '@angular/core';

describe('CounterService', () => {
  it('emits current value to new subscribers (BehaviorSubject) and on every change', () => {
    const svc = new CounterService();
    const seen: number[] = [];
    svc.count$.subscribe((v) => seen.push(v));
    svc.increment();
    svc.increment(5);
    svc.reset();
    expect(seen).toEqual([0, 1, 6, 0]);
    expect(svc.value).toBe(0);
  });
});

@Component({
  standalone: true,
  imports: [CounterButtonsComponent, CounterDisplayComponent],
  template: `<app-counter-buttons></app-counter-buttons><app-counter-display></app-counter-display>`,
})
class SiblingsHostComponent {}

describe('Sibling communication through CounterService', () => {
  it('a click in one sibling updates the other sibling', () => {
    const fixture = TestBed.configureTestingModule({ imports: [SiblingsHostComponent] }).createComponent(
      SiblingsHostComponent
    );
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.svc-value')?.textContent).toContain('Shared count: 0');

    (el.querySelector('.svc-inc') as HTMLButtonElement).click();
    (el.querySelector('.svc-inc') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.svc-value')?.textContent).toContain('Shared count: 2');

    (el.querySelector('.svc-reset') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.svc-value')?.textContent).toContain('Shared count: 0');
  });
});
