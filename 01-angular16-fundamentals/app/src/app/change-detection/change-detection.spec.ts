import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CdStore } from './cd-store.service';
import { ChangeDetectionPageComponent } from './change-detection-page.component';

describe('Change detection: Default vs OnPush', () => {
  let fixture: ComponentFixture<ChangeDetectionPageComponent>;
  let el: HTMLElement;
  const text = (sel: string) => el.querySelector(sel)?.textContent?.trim();
  const click = (sel: string) => (el.querySelector(sel) as HTMLButtonElement).click();

  beforeEach(() => {
    TestBed.inject(CdStore).reset();
    // The page (Default strategy) is the host, so its OnPush children behave like in the real app.
    fixture = TestBed.createComponent(ChangeDetectionPageComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('mutating an @Input object updates the Default child but NOT the OnPush child', () => {
    click('button.mutate');
    fixture.detectChanges();
    expect(text('app-default-user-card .name')).toBe('Ada (mutated 1)');
    expect(text('app-onpush-user-card .name')).toBe('Ada'); // stale: same reference
  });

  it('replacing the @Input object (new reference) updates both children', () => {
    click('button.mutate');
    fixture.detectChanges();
    click('button.replace');
    fixture.detectChanges();
    expect(text('app-default-user-card .name')).toBe('Grace (replaced 2)');
    expect(text('app-onpush-user-card .name')).toBe('Grace (replaced 2)');
  });

  it('OnPush component: async state change is ignored without markForCheck', fakeAsync(() => {
    click('app-onpush-ticker button.silent');
    fixture.detectChanges(); // the click itself marks the view dirty -> renders 0
    tick(500);
    fixture.detectChanges(); // app-wide CD runs, but the OnPush view is not dirty
    expect(text('.ticker-value')).toBe('0');
    expect(fixture.debugElement.query((d) => d.name === 'app-onpush-ticker').componentInstance.value).toBe(1);
  }));

  it('OnPush component: markForCheck makes the async change visible', fakeAsync(() => {
    click('app-onpush-ticker button.marked');
    fixture.detectChanges();
    tick(500);
    fixture.detectChanges();
    expect(text('.ticker-value')).toBe('1');
  }));

  it('a later markForCheck also reveals the earlier "silent" change (state was there all along)', fakeAsync(() => {
    click('app-onpush-ticker button.silent');
    fixture.detectChanges(); // consume the "dirty" flag set by the click itself
    tick(500);
    fixture.detectChanges();
    expect(text('.ticker-value')).toBe('0');
    click('app-onpush-ticker button.marked');
    tick(500);
    fixture.detectChanges();
    expect(text('.ticker-value')).toBe('2');
  }));

  it('OnPush + plain field changed from outside: NOT rendered', () => {
    click('button.inc-plain');
    fixture.detectChanges();
    expect(text('app-onpush-sources .plain')).toBe('0');
    expect(TestBed.inject(CdStore).plainCount).toBe(1);
  });

  it('OnPush + async pipe: rendered (async pipe calls markForCheck) and the stale plain field catches up', () => {
    click('button.inc-plain');
    fixture.detectChanges();
    click('button.inc-obs');
    fixture.detectChanges();
    expect(text('app-onpush-sources .async')).toBe('1');
    expect(text('app-onpush-sources .plain')).toBe('1'); // whole view refreshed once dirty
  });

  it('OnPush + signal read in template: rendered', () => {
    click('button.inc-signal');
    fixture.detectChanges();
    expect(text('app-onpush-sources .signal')).toBe('1');
    expect(text('app-onpush-sources .async')).toBe('0');
  });
});
