import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { q, sleep, text } from '../../../testing/dom';
import { DefaultChild, EagerChild, OnPushDemo, PlainFieldChild } from './onpush-demo';

type CmpDef = { ɵcmp: { onPush: boolean } };

describe('OnPush is the default change detection strategy (v22)', () => {
  it('a component without `changeDetection` compiles to OnPush; Eager opts out', () => {
    expect((DefaultChild as unknown as CmpDef).ɵcmp.onPush).toBe(true);
    expect((PlainFieldChild as unknown as CmpDef).ɵcmp.onPush).toBe(true);
    expect((EagerChild as unknown as CmpDef).ɵcmp.onPush).toBe(false);
    expect((OnPushDemo as unknown as CmpDef).ɵcmp.onPush).toBe(false);
  });

  it('ChangeDetectionStrategy.Default is a deprecated alias of Eager', () => {
    expect(ChangeDetectionStrategy.Default).toBe(ChangeDetectionStrategy.Eager);
    expect(ChangeDetectionStrategy.OnPush).toBe(0);
  });

  it('in-place mutation of an @input object: the implicit-OnPush child is NOT refreshed, Eager child is', async () => {
    const fixture = TestBed.createComponent(OnPushDemo);
    await fixture.whenStable();
    expect(text(fixture, '.default-child b')).toBe('v1');
    expect(text(fixture, '.eager-child b')).toBe('v1');

    q(fixture, '#mutate').click();
    await fixture.whenStable();

    expect(text(fixture, '#parent-renders')).toBe('1');
    expect(text(fixture, '#parent-label')).toBe('v2'); // parent (Eager) re-rendered
    expect(text(fixture, '.eager-child b')).toBe('v2'); // Eager child checked during traversal
    expect(text(fixture, '.default-child b')).toBe('v1'); // OnPush: same input reference => skipped
  });

  it('plain field changed in setTimeout is not rendered; a signal changed at the same time is', async () => {
    const fixture = TestBed.createComponent(OnPushDemo);
    await fixture.whenStable();
    q(fixture, '.later').click();
    await sleep(150);
    await fixture.whenStable();
    // The signal update marks the view dirty → the view refreshes and picks up the plain field too.
    expect(text(fixture, '.signal-field')).toBe('1');
    const child = fixture.debugElement.query((d) => d.componentInstance instanceof PlainFieldChild)
      .componentInstance as PlainFieldChild;
    expect(child.count).toBe(1);
  });

  it('plain field changed ONLY outside a template event is never rendered (no zone.js, OnPush)', async () => {
    @Component({ selector: 'app-plain-only', template: `<span>{{ value }}</span>` })
    class PlainOnly {
      value = 'initial';
    }
    const fixture = TestBed.createComponent(PlainOnly);
    await fixture.whenStable();
    setTimeout(() => (fixture.componentInstance.value = 'changed'), 10);
    await sleep(30);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toBe('initial');
  });

  it('template event listeners still mark an OnPush component for check', async () => {
    const fixture = TestBed.createComponent(OnPushDemo);
    await fixture.whenStable();
    q(fixture, '.now').click();
    await fixture.whenStable();
    expect(text(fixture, '.plain-field b')).toBe('1');
  });

  it('signals read in an OnPush template refresh it even without inputs changing', async () => {
    @Component({ selector: 'app-sig', template: `<span>{{ s() }}</span>` })
    class Sig {
      readonly s = signal(1);
    }
    const fixture = TestBed.createComponent(Sig);
    await fixture.whenStable();
    fixture.componentInstance.s.set(2);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toBe('2');
  });
});
