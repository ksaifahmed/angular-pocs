import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChildCardComponent } from './child-card.component';

/** Host component = the most realistic way to test @Input/@Output wiring. */
@Component({
  standalone: true,
  imports: [ChildCardComponent],
  template: `<app-child-card [title]="title" [count]="count" [step]="3" highlighted (increment)="received.push($event)"></app-child-card>`,
})
class HostComponent {
  title = 'Hello';
  count = 7;
  received: number[] = [];
}

describe('ChildCardComponent (@Input / @Output)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.configureTestingModule({ imports: [HostComponent] }).createComponent(HostComponent);
    fixture.detectChanges();
    el = fixture.nativeElement;
  });

  it('renders inputs passed by the parent (required title + count)', () => {
    expect(el.querySelector('.title')?.textContent).toContain('Hello');
    expect(el.querySelector('.count')?.textContent).toContain('7');
  });

  it('re-renders when the parent changes an input', () => {
    fixture.componentInstance.title = 'Changed';
    fixture.detectChanges();
    expect(el.querySelector('.title')?.textContent).toContain('Changed');
  });

  it('booleanAttribute transform turns a bare attribute into true', () => {
    expect(el.querySelector('.card')?.classList).toContain('highlighted');
  });

  it('emits the step through @Output when clicked', () => {
    (el.querySelector('button.inc') as HTMLButtonElement).click();
    expect(fixture.componentInstance.received).toEqual([3]);
  });

  it('can also be tested directly with setInput (v14.1+)', () => {
    const direct = TestBed.createComponent(ChildCardComponent);
    direct.componentRef.setInput('title', 'Direct');
    direct.detectChanges();
    expect(direct.nativeElement.querySelector('.title').textContent).toContain('Direct');
    expect(direct.componentInstance.highlighted).toBeFalse();
  });
});
