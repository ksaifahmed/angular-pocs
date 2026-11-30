import { ComponentFixture } from '@angular/core/testing';

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function q(fixture: ComponentFixture<unknown>, selector: string): HTMLElement {
  const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`No element for selector ${selector}`);
  return el;
}

export function qq(fixture: ComponentFixture<unknown>, selector: string): HTMLElement[] {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector));
}

export function text(fixture: ComponentFixture<unknown>, selector: string): string {
  return q(fixture, selector).textContent?.trim() ?? '';
}

/** Types into an input like a user: set value, fire `input`, then `blur` (marks touched). */
export function typeInto(fixture: ComponentFixture<unknown>, selector: string, value: string) {
  const input = q(fixture, selector) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('blur'));
}

export function key(el: HTMLElement, k: string, init: KeyboardEventInit = {}) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
}
