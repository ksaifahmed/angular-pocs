import { TestBed, ComponentFixture, discardPeriodicTasks, fakeAsync } from '@angular/core/testing';
import { FundamentalsPageComponent } from './fundamentals-page.component';
import { LegacyGreetingModule } from './legacy-module/legacy-greeting.module';
import { LegacyGreetingComponent } from './legacy-module/legacy-greeting.component';
import { LifecycleLogService } from './lifecycle-log.service';

describe('FundamentalsPageComponent', () => {
  let fixture: ComponentFixture<FundamentalsPageComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(FundamentalsPageComponent);
    TestBed.inject(LifecycleLogService).clear();
    el = fixture.nativeElement;
  });

  afterEach(() => fixture.destroy());

  it('interpolation + property/event binding update the greeting', fakeAsync(() => {
    fixture.detectChanges();
    const input = el.querySelector('.name-input') as HTMLInputElement;
    expect(input.value).toBe('Angular');
    input.value = 'Signals';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.greeting')?.textContent).toContain('Hello, Signals! (7 chars)');
    discardPeriodicTasks(); // the DestroyRef demo's interval
  }));

  it('child @Output events update the parent total', fakeAsync(() => {
    fixture.detectChanges();
    const buttons = el.querySelectorAll('button.inc');
    (buttons[0] as HTMLButtonElement).click(); // +1
    (buttons[1] as HTMLButtonElement).click(); // +5
    fixture.detectChanges();
    expect(el.querySelector('.parent-total')?.textContent).toContain('6');
    expect(el.querySelectorAll('.count')[0].textContent).toContain('6');
    discardPeriodicTasks();
  }));

  it('renders the lifecycle log and records destroy when the child is toggled off', fakeAsync(() => {
    fixture.detectChanges();
    (el.querySelector('.toggle-lc') as HTMLButtonElement).click();
    fixture.detectChanges();
    const items = Array.from(el.querySelectorAll('.log li')).map((li) => li.textContent?.trim());
    expect(items).toContain('ngOnInit');
    expect(items[items.length - 1]).toBe('ngOnDestroy');
    discardPeriodicTasks();
  }));

  it('renders the NgModule-declared component inside a standalone component', fakeAsync(() => {
    fixture.detectChanges();
    expect(el.querySelector('.legacy')?.textContent).toContain('Hello ANGULAR from an NgModule component.');
    discardPeriodicTasks();
  }));
});

describe('LegacyGreetingModule', () => {
  it('can be used from a classic TestBed module config (declarations come from the module)', () => {
    TestBed.configureTestingModule({ imports: [LegacyGreetingModule] });
    const fixture = TestBed.createComponent(LegacyGreetingComponent);
    fixture.componentInstance.name = 'module';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.legacy').textContent).toContain('MODULE');
    expect(fixture.nativeElement.querySelectorAll('li').length).toBe(2);
  });
});
