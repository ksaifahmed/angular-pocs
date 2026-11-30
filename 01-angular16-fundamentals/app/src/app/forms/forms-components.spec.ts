import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormComponent } from './reactive-form.component';
import { TemplateFormComponent } from './template-form.component';
import { UsernameService } from './username.service';

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
}

describe('ReactiveFormComponent (typed reactive form)', () => {
  let fixture: ComponentFixture<ReactiveFormComponent>;
  let cmp: ReactiveFormComponent;
  let el: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(ReactiveFormComponent);
    cmp = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const fillValid = () => {
    cmp.form.setValue({
      username: 'alice',
      email: 'alice@example.com',
      age: 30,
      passwords: { password: 'secret1', confirm: 'secret1' },
    });
  };

  it('starts INVALID with typed, non-null initial values', () => {
    expect(cmp.form.status).toBe('INVALID');
    const v = cmp.form.getRawValue();
    // compile-time: v.username is `string`, v.age is `number | null`
    expect(v).toEqual({ username: '', email: '', age: null, passwords: { password: '', confirm: '' } });
  });

  it('nonNullable controls reset to their initial value instead of null', () => {
    cmp.form.controls.username.setValue('bob');
    cmp.form.controls.age.setValue(40);
    cmp.form.reset();
    expect(cmp.form.controls.username.value).toBe(''); // not null
    expect(cmp.form.controls.age.value).toBeNull(); // nullable control
  });

  it('shows the cross-field mismatch error from the passwords group', () => {
    type(el.querySelector('.password') as HTMLInputElement, 'secret1');
    type(el.querySelector('.confirm') as HTMLInputElement, 'secret2');
    fixture.detectChanges();
    expect(el.querySelector('.mismatch')?.textContent).toContain('Passwords do not match.');
  });

  it('sync custom validator error is rendered', () => {
    type(el.querySelector('.username') as HTMLInputElement, 'test-user');
    fixture.detectChanges();
    expect(el.querySelector('.username-error')?.textContent).toContain('No "test" usernames.');
  });

  it('async validator: PENDING then "Username is taken."', fakeAsync(() => {
    fillValid();
    cmp.form.controls.username.setValue('admin');
    fixture.detectChanges();
    expect(cmp.form.status).toBe('PENDING');
    expect(el.querySelector('.pending')).not.toBeNull();
    expect((el.querySelector('button.submit') as HTMLButtonElement).disabled).toBeTrue();

    tick(300 + UsernameService.LATENCY_MS);
    fixture.detectChanges();
    expect(cmp.form.status).toBe('INVALID');
    expect(el.querySelector('.username-error')?.textContent).toContain('Username is taken.');
  }));

  it('submits a fully typed value once valid', fakeAsync(() => {
    fillValid();
    tick(300 + UsernameService.LATENCY_MS);
    fixture.detectChanges();
    expect(cmp.form.status).toBe('VALID');
    (el.querySelector('button.submit') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(cmp.submitted?.username).toBe('alice');
    expect(el.querySelector('.submitted')?.textContent).toContain('alice@example.com');
  }));

  it('min(18) on the nullable age control', () => {
    cmp.form.controls.age.setValue(12);
    expect(cmp.form.controls.age.hasError('min')).toBeTrue();
  });
});

describe('TemplateFormComponent (template-driven)', () => {
  let fixture: ComponentFixture<TemplateFormComponent>;
  let el: HTMLElement;

  beforeEach(fakeAsync(() => {
    fixture = TestBed.createComponent(TemplateFormComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
    tick(); // ngModel registers controls asynchronously
  }));

  it('two-way binds input -> model', fakeAsync(() => {
    type(el.querySelector('input[name=name]') as HTMLInputElement, 'Ann');
    tick();
    fixture.detectChanges();
    expect(fixture.componentInstance.model.name).toBe('Ann');
  }));

  it('model -> input after a tick (ngModel writes asynchronously)', fakeAsync(() => {
    fixture.componentInstance.model.email = 'x@y.z';
    fixture.detectChanges();
    tick();
    expect((el.querySelector('input[name=email]') as HTMLInputElement).value).toBe('x@y.z');
  }));

  it('shows required error after touch and keeps submit disabled', fakeAsync(() => {
    type(el.querySelector('input[name=name]') as HTMLInputElement, '');
    tick();
    fixture.detectChanges();
    expect(el.querySelector('.name-error')?.textContent).toContain('Name is required.');
    expect((el.querySelector('button.submit') as HTMLButtonElement).disabled).toBeTrue();
  }));

  it('custom validator directive (appForbiddenName) works in template-driven forms', fakeAsync(() => {
    type(el.querySelector('input[name=name]') as HTMLInputElement, 'Bob');
    tick();
    fixture.detectChanges();
    expect(el.querySelector('.name-error')?.textContent).toContain('"bob" is not allowed.');
  }));

  it('submits when valid and resets the form', fakeAsync(() => {
    type(el.querySelector('input[name=name]') as HTMLInputElement, 'Ann');
    type(el.querySelector('input[name=email]') as HTMLInputElement, 'ann@example.com');
    tick();
    fixture.detectChanges();
    const submit = el.querySelector('button.submit') as HTMLButtonElement;
    expect(submit.disabled).toBeFalse();
    submit.click();
    tick();
    fixture.detectChanges();
    expect(fixture.componentInstance.submitted).toEqual({ name: 'Ann', email: 'ann@example.com' });
    expect(fixture.componentInstance.model.name).toBe('');
  }));
});
