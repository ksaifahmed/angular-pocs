import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { q, text } from '../../../testing/dom';
import { TemplateSyntaxDemo } from './template-syntax-demo';

describe('Template syntax additions', () => {
  async function render() {
    const fixture = TestBed.createComponent(TemplateSyntaxDemo);
    await fixture.whenStable();
    return fixture;
  }

  it('arrow functions inside interpolations', async () => {
    const fixture = await render();
    expect(text(fixture, '#arrow')).toBe('SIGNAL REACTIVE');
  });

  it('arrow function + array spread inside an event listener', async () => {
    const fixture = await render();
    q(fixture, '#add-word').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.words()).toEqual(['a', 'signal', 'is', 'reactive', 'new']);
    expect(text(fixture, '#arrow')).toBe('SIGNAL REACTIVE NEW');
  });

  it('array spread and object spread (with @let)', async () => {
    const fixture = await render();
    expect(text(fixture, '#spread-array')).toBe('angular, vitest, aria, forms');
    expect(text(fixture, '#spread-object')).toBe('Ada is owner (was admin)');
  });

  it('instanceof', async () => {
    const fixture = await render();
    expect(text(fixture, '#instanceof')).toBe('API error');
    fixture.componentInstance.failure.set(new Error('x'));
    await fixture.whenStable();
    expect(text(fixture, '#instanceof')).toBe('other error');
  });

  it('comments inside an element tag are ignored; **, typeof and in operators work', async () => {
    const fixture = await render();
    const btn = q(fixture, '#commented');
    expect(btn.textContent).toContain('n = 3, n ** 2 = 9, typeof n: number');
    expect(btn.textContent).toContain("'name' in user: true");
    btn.click();
    await fixture.whenStable();
    expect(btn.textContent).toContain('n = 4, n ** 2 = 16');
  });

  it('exhaustive @switch with @default never;', async () => {
    const fixture = await render();
    expect(text(fixture, '#shape')).toBe('circle');
    fixture.componentInstance.toggleShape();
    await fixture.whenStable();
    expect(text(fixture, '#shape')).toBe('square');
  });

  it('template literals', async () => {
    const fixture = await render();
    expect(text(fixture, '#tpl-literal')).toBe('Ada has 2 items');
  });

  it('@boundary catches a rendering error and @error exposes $error / $reset', async () => {
    // keep the expected error from failing the test via the global error handler
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: () => {} } }] });
    const fixture = await render();
    expect(text(fixture, '#boundary-ok')).toBe('all good');
    q(fixture, '#show-boom').click();
    await fixture.whenStable();
    expect(text(fixture, '#boundary-error')).toContain('Boom component failed to render');
    q(fixture, '#boundary-reset').click();
    await fixture.whenStable();
    expect(text(fixture, '#boundary-ok')).toBe('all good');
  });
});
