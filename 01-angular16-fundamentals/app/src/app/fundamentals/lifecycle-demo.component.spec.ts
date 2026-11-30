import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgIf } from '@angular/common';
import { LifecycleDemoComponent } from './lifecycle-demo.component';
import { LifecycleLogService } from './lifecycle-log.service';

@Component({
  standalone: true,
  imports: [NgIf, LifecycleDemoComponent],
  template: `<app-lifecycle-demo *ngIf="show" [value]="value"></app-lifecycle-demo>`,
})
class HostComponent {
  show = true;
  value = 'a';
}

describe('LifecycleDemoComponent (hooks order)', () => {
  it('logs constructor -> ngOnChanges -> ngOnInit, then ngOnChanges on change, then ngOnDestroy', () => {
    const fixture = TestBed.configureTestingModule({ imports: [HostComponent] }).createComponent(HostComponent);
    const log = TestBed.inject(LifecycleLogService);
    log.clear();

    fixture.detectChanges();
    expect(log.entries).toEqual(['constructor', 'ngOnChanges value: undefined -> "a" (first: true)', 'ngOnInit']);

    fixture.componentInstance.value = 'b';
    fixture.detectChanges();
    expect(log.entries[3]).toBe('ngOnChanges value: "a" -> "b" (first: false)');

    fixture.componentInstance.show = false;
    fixture.detectChanges();
    expect(log.entries[log.entries.length - 1]).toBe('ngOnDestroy');
    expect(log.entries.length).toBe(5);
  });

  it('ngOnInit runs only once even if inputs change many times', () => {
    const fixture = TestBed.configureTestingModule({ imports: [HostComponent] }).createComponent(HostComponent);
    const log = TestBed.inject(LifecycleLogService);
    log.clear();
    fixture.detectChanges();
    ['x', 'y', 'z'].forEach((v) => {
      fixture.componentInstance.value = v;
      fixture.detectChanges();
    });
    expect(log.entries.filter((e) => e === 'ngOnInit').length).toBe(1);
    expect(log.entries.filter((e) => e.startsWith('ngOnChanges')).length).toBe(4);
  });
});
