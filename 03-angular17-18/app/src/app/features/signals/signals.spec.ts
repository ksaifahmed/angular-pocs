import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CounterChange, CounterComponent } from './counter.component';
import { PanelComponent } from './panel.component';
import { RatingComponent } from './rating.component';
import { SignalsDemoComponent } from './signals-demo.component';

describe('Signal inputs + output() — CounterComponent', () => {
  let fixture: ComponentFixture<CounterComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CounterComponent] });
    fixture = TestBed.createComponent(CounterComponent);
    el = fixture.nativeElement;
  });

  it('input.required() throws if read before it is set', () => {
    expect(() => fixture.detectChanges()).toThrowError(/NG0950/);
  });

  it('reads input() values and derives computed() state from them', () => {
    fixture.componentRef.setInput('start', 5);
    fixture.detectChanges();
    expect(el.querySelector('.value')?.textContent).toBe('5');
    expect(el.querySelector('.double')?.textContent).toContain('10');
    expect(el.querySelector('.label')?.textContent).toBe('Counter'); // default value
  });

  it('uses the alias as the public input name', () => {
    fixture.componentRef.setInput('start', 0);
    fixture.componentRef.setInput('counterLabel', 'Aliased');
    fixture.detectChanges();
    expect(el.querySelector('.label')?.textContent).toBe('Aliased');
    expect(fixture.componentInstance.label()).toBe('Aliased');
  });

  it('applies transforms (numberAttribute, booleanAttribute)', () => {
    fixture.componentRef.setInput('start', 1);
    fixture.componentRef.setInput('step', '3'); // string from an attribute -> number
    fixture.componentRef.setInput('disabled', ''); // bare attribute -> true
    fixture.detectChanges();
    expect(fixture.componentInstance.step()).toBe(3);
    expect(fixture.componentInstance.disabled()).toBeTrue();
    expect((el.querySelector('.inc') as HTMLButtonElement).disabled).toBeTrue();
  });

  it('output() emits through OutputEmitterRef.subscribe()', () => {
    const emitted: CounterChange[] = [];
    const sub = fixture.componentInstance.changed.subscribe((c) => emitted.push(c));
    fixture.componentRef.setInput('start', 5);
    fixture.componentRef.setInput('step', 2);
    fixture.detectChanges();

    (el.querySelector('.inc') as HTMLButtonElement).click();
    (el.querySelector('.dec') as HTMLButtonElement).click();
    expect(emitted).toEqual([
      { previous: 5, next: 7 },
      { previous: 5, next: 3 }, // input is owned by the parent: it did not change
    ]);
    sub.unsubscribe();
  });
});

@Component({
  standalone: true,
  imports: [RatingComponent],
  template: `<app-rating [(value)]="rating" /><span class="parent">{{ rating() }}</span>`,
})
class RatingHostComponent {
  readonly rating = signal(2);
}

describe('model() two-way binding — RatingComponent', () => {
  let fixture: ComponentFixture<RatingHostComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RatingHostComponent] });
    fixture = TestBed.createComponent(RatingHostComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('parent -> child: child reflects the parent signal', () => {
    expect(el.querySelectorAll('.star.on').length).toBe(2);
    fixture.componentInstance.rating.set(4);
    fixture.detectChanges();
    expect(el.querySelectorAll('.star.on').length).toBe(4);
  });

  it('child -> parent: value.set() in the child updates the parent signal', () => {
    (el.querySelectorAll('.star')[4] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.rating()).toBe(5);
    expect(el.querySelector('.parent')?.textContent).toBe('5');

    (el.querySelector('.clear') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.rating()).toBe(0);
  });

  it('a model is also subscribable like an output (valueChange)', () => {
    const rating = fixture.debugElement.query(By.directive(RatingComponent)).componentInstance as RatingComponent;
    const seen: number[] = [];
    rating.value.subscribe((v) => seen.push(v));
    rating.value.set(3);
    expect(seen).toEqual([3]);
  });
});

describe('Signal queries — SignalsDemoComponent', () => {
  let fixture: ComponentFixture<SignalsDemoComponent>;
  let component: SignalsDemoComponent;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SignalsDemoComponent] });
    fixture = TestBed.createComponent(SignalsDemoComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('viewChildren() returns every CounterComponent declared in the template', () => {
    // Main + Disabled + 2 projected into <app-panel>
    expect(component.allCounters().length).toBe(4);
    expect(el.querySelector('.counter-count')?.textContent).toBe('4');
    expect(el.querySelector('.counter-labels')?.textContent).toBe('Main, Disabled, Projected A, Projected B');
  });

  it('viewChildren() updates when @for adds counters', () => {
    component.addCounter();
    component.addCounter();
    fixture.detectChanges();
    expect(component.allCounters().length).toBe(6);
    expect(el.querySelector('.counter-count')?.textContent).toBe('6');
    expect(el.querySelector('.counter-labels')?.textContent).toContain('Extra, Extra');
    // the new children's required inputs are bound once CD has finished
    expect(component.allCounters().map((c) => c.start())).toContain(11);
  });

  it('viewChild.required() and viewChild(ref) resolve', () => {
    expect(component.firstCounter().label()).toBe('Main');
    expect(el.querySelector('.first-label')?.textContent).toBe('Main');
    expect(component.nameInput()?.nativeElement.tagName).toBe('INPUT');
  });

  it('contentChild()/contentChildren() inside PanelComponent see projected content', () => {
    const panel = fixture.debugElement.query(By.directive(PanelComponent)).componentInstance as PanelComponent;
    expect(panel.counters().length).toBe(2);
    expect(panel.titleText()).toBe('Projected heading');
    expect(el.querySelector('.projected-title')?.textContent).toBe('Projected heading');
    expect(el.querySelector('.projected-count')?.textContent).toBe('2');
  });

  it('parent handles (changed) output and re-binds the input', () => {
    (el.querySelector('#inputs .inc') as HTMLButtonElement).click(); // step="2"
    fixture.detectChanges();
    expect(component.count()).toBe(5);
    expect(el.querySelector('#inputs .value')?.textContent).toBe('5');
    expect(el.querySelector('#inputs .log')?.textContent).toContain('changed 3 -> 5');
  });

  it('[(value)] with model() keeps parent and child in sync', () => {
    (el.querySelectorAll('#model .star')[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.rating-value')?.textContent).toBe('4');
  });

  it('a signal input can be bound by the router (withComponentInputBinding) or setInput', () => {
    expect(el.querySelector('.tab')?.textContent).toBe('inputs');
    fixture.componentRef.setInput('tab', 'queries');
    fixture.detectChanges();
    expect(el.querySelector('.tab')?.textContent).toBe('queries');
  });
});
