import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TemplateSyntaxDemo } from './template-syntax-demo';

describe('Template expression syntax (v19 / v20)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  async function setup() {
    const fixture = TestBed.createComponent(TemplateSyntaxDemo);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const text = (id: string) => el.querySelector(`[data-testid=${id}]`)!.textContent!.trim();
    return { fixture, cmp: fixture.componentInstance, el, text };
  }

  it('@let declares template-local values', async () => {
    const { text } = await setup();
    expect(text('let')).toBe('Ada Lovelace owes 20');
  });

  it('untagged template literals (v19.2)', async () => {
    const { text } = await setup();
    expect(text('literal')).toBe('Hello, Ada Lovelace!');
  });

  it('tagged template literals call a component method as the tag (v20)', async () => {
    const { text } = await setup();
    expect(text('tagged')).toBe('HI ADA');
  });

  it('exponentiation operator ** (v20)', async () => {
    const { fixture, cmp, text } = await setup();
    expect(text('pow')).toBe('2 ** 10 = 1024');
    cmp.exp.set(3);
    await fixture.whenStable();
    expect(text('pow')).toBe('2 ** 3 = 8');
  });

  it('`in` operator (v20)', async () => {
    const { fixture, cmp, text } = await setup();
    expect(text('in')).toBe('has email');
    cmp.toggleEmail();
    await fixture.whenStable();
    expect(text('in')).toBe('no email');
  });

  it('typeof operator (v19)', async () => {
    const { text } = await setup();
    expect(text('typeof')).toBe('number');
  });

  it('template literal in a [class] binding', async () => {
    const { fixture, cmp, el } = await setup();
    const p = () => el.querySelector('[data-testid=class-literal]')!;
    expect(p().className).toBe('badge badge-few');
    cmp.qty.set(5);
    await fixture.whenStable();
    expect(p().className).toBe('badge badge-many');
  });

  it('`void` discards the handler return value, so false does not preventDefault (v20)', async () => {
    const { fixture, text, el } = await setup();
    const box = el.querySelector('[data-testid=void-checkbox]') as HTMLInputElement;
    box.click();
    await fixture.whenStable();
    expect(text('tracked')).toBe('checkbox');
    expect(box.checked).toBeTrue(); // would be false if `return false` reached the DOM event
  });
});
