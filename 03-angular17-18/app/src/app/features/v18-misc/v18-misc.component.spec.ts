import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlEvent,
  FormControl,
  PristineChangeEvent,
  StatusChangeEvent,
  TouchedChangeEvent,
  ValueChangeEvent,
  Validators,
} from '@angular/forms';
import { V18MiscComponent, describeControlEvent } from './v18-misc.component';

describe('V18MiscComponent', () => {
  let fixture: ComponentFixture<V18MiscComponent>;
  let component: V18MiscComponent;
  let el: HTMLElement;
  const text = (selector: string) => el.querySelector(selector)?.textContent?.trim();

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [V18MiscComponent] });
    fixture = TestBed.createComponent(V18MiscComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  describe('ng-content fallback content', () => {
    it('renders fallback content when nothing is projected', () => {
      expect(text('#card-empty .card-header')).toBe('Default title');
      expect(text('#card-empty .card-body')).toBe('Nothing to show.');
      expect(text('#card-empty .card-footer')).toContain('Default footer');
    });

    it('replaces fallback content when something is projected', () => {
      expect(text('#card-full .card-header')).toBe('Custom title');
      expect(text('#card-full .card-body')).toBe('Projected body text.');
      expect(text('#card-full .card-footer')).toBe('Custom footer');
      expect(el.querySelector('#card-full')?.textContent).not.toContain('Default');
    });
  });

  describe('unified control events (AbstractControl.events)', () => {
    it('a standalone FormControl emits value, status, touched and pristine events', () => {
      const ctrl = new FormControl('', Validators.required);
      const events: ControlEvent[] = [];
      ctrl.events.subscribe((e) => events.push(e));

      ctrl.setValue('hello');
      ctrl.markAsTouched();
      ctrl.markAsDirty();

      expect(events.some((e) => e instanceof ValueChangeEvent && e.value === 'hello')).toBeTrue();
      expect(events.some((e) => e instanceof StatusChangeEvent && e.status === 'VALID')).toBeTrue();
      expect(events.some((e) => e instanceof TouchedChangeEvent && e.touched)).toBeTrue();
      expect(events.some((e) => e instanceof PristineChangeEvent && !e.pristine)).toBeTrue();
      expect(events.every((e) => e.source === ctrl)).toBeTrue();
    });

    it('describeControlEvent() maps each event class', () => {
      const ctrl = new FormControl(1);
      expect(describeControlEvent(new ValueChangeEvent(2, ctrl))).toBe('value: 2');
      expect(describeControlEvent(new StatusChangeEvent('INVALID', ctrl))).toBe('status: INVALID');
      expect(describeControlEvent(new TouchedChangeEvent(true, ctrl))).toBe('touched: true');
      expect(describeControlEvent(new PristineChangeEvent(false, ctrl))).toBe('pristine: false');
    });

    it('typing + blurring in the bound input bubbles child events up to form.events', () => {
      const input = el.querySelector('#form-events input') as HTMLInputElement;
      input.value = 'a@b.co';
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      const log = component.events();
      // NOTE: an event re-emitted by a PARENT carries the parent's value, but `source` is the child that originated it
      expect(log).toContain('[email] value: {"email":"a@b.co"}');
      expect(log).toContain('[email] status: VALID');
      expect(log).toContain('[email] pristine: false');
      expect(log).toContain('[email] touched: true');
      expect(text('#form-events .log')).toContain('a@b.co');
    });

    it('submit and reset emit FormSubmittedEvent / FormResetEvent', () => {
      (el.querySelector('#form-events button[type="submit"]') as HTMLButtonElement).click();
      const form = el.querySelector('#form-events form') as HTMLFormElement;
      form.dispatchEvent(new Event('reset'));
      fixture.detectChanges();
      expect(component.events()).toContain('[form] submitted');
      expect(component.events()).toContain('[form] reset');
    });
  });

  describe('@let template variables', () => {
    it('declares and renders local template variables', () => {
      expect(text('.full-name')).toBe('Ada Lovelace');
      expect(text('.total')).toBe('49.75');
    });

    it('re-evaluates @let when its signal dependencies change', () => {
      component.user.set({ first: 'Grace', last: 'Hopper', orders: [1, 2, 3] });
      fixture.detectChanges();
      expect(text('.full-name')).toBe('Grace Hopper');
      expect(text('.total')).toBe('6');
    });

    it('@let can alias a form control', () => {
      expect(text('.email-valid')).toBe('false');
      component.form.controls.email.setValue('x@y.io');
      fixture.detectChanges();
      expect(text('.email-valid')).toBe('true');
    });
  });
});
