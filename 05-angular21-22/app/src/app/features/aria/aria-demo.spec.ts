import { TestBed } from '@angular/core/testing';
import { key, q, qq, text } from '../../../testing/dom';
import { AriaDemo } from './aria-demo';

describe('Angular Aria (@angular/aria)', () => {
  async function render() {
    const fixture = TestBed.createComponent(AriaDemo);
    await fixture.whenStable();
    return fixture;
  }

  describe('tabs', () => {
    it('adds WAI-ARIA roles and relationships', async () => {
      const fixture = await render();
      expect(q(fixture, '[ngTabList]').getAttribute('role')).toBe('tablist');
      expect(q(fixture, '[ngTabList]').getAttribute('aria-orientation')).toBe('horizontal');
      const tabs = qq(fixture, '[ngTab]');
      const panels = qq(fixture, '[ngTabPanel]');
      expect(tabs.map((t) => t.getAttribute('role'))).toEqual(['tab', 'tab', 'tab']);
      expect(panels.map((p) => p.getAttribute('role'))).toEqual(['tabpanel', 'tabpanel', 'tabpanel']);
      // tab -> panel (aria-controls) and panel -> tab (aria-labelledby)
      expect(tabs[0].getAttribute('aria-controls')).toBe(panels[0].id);
      expect(panels[0].getAttribute('aria-labelledby')).toBe(tabs[0].id);
    });

    it('reflects the selected tab, uses roving tabindex and makes hidden panels inert', async () => {
      const fixture = await render();
      const tabs = qq(fixture, '[ngTab]');
      const panels = qq(fixture, '[ngTabPanel]');
      expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
      expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
      expect(panels[0].hasAttribute('inert')).toBe(false);
      expect(panels[1].hasAttribute('inert')).toBe(true);
      // lazy content: only the visible panel's ngTabContent is rendered
      expect(panels[0].textContent).toContain('Headless directives');
    });

    it('ArrowRight / End / Home move focus and (selectionMode=follow) selection', async () => {
      const fixture = await render();
      const tabs = qq(fixture, '[ngTab]');
      tabs[0].focus();
      key(tabs[0], 'ArrowRight');
      await fixture.whenStable();
      expect(fixture.componentInstance.selectedTab()).toBe('v21');
      expect(tabs[1].getAttribute('aria-selected')).toBe('true');
      expect(tabs[1].getAttribute('tabindex')).toBe('0');
      expect(text(fixture, '#selected-tab')).toBe('v21');

      key(tabs[1], 'End');
      await fixture.whenStable();
      expect(fixture.componentInstance.selectedTab()).toBe('v22');
      expect(qq(fixture, '[ngTabPanel]')[2].textContent).toContain('OnPush by default');

      key(tabs[2], 'Home');
      await fixture.whenStable();
      expect(fixture.componentInstance.selectedTab()).toBe('overview');
    });

    it('two-way binds [(selectedTab)] from the model side', async () => {
      const fixture = await render();
      fixture.componentInstance.selectedTab.set('v22');
      await fixture.whenStable();
      expect(qq(fixture, '[ngTab]')[2].getAttribute('aria-selected')).toBe('true');
    });
  });

  describe('listbox', () => {
    it('renders role=listbox / option with aria-multiselectable and aria-selected', async () => {
      const fixture = await render();
      const lb = q(fixture, '[ngListbox]');
      expect(lb.getAttribute('role')).toBe('listbox');
      expect(lb.getAttribute('aria-multiselectable')).toBe('true');
      const options = qq(fixture, '[ngOption]');
      expect(options.map((o) => o.getAttribute('role'))).toEqual(['option', 'option', 'option', 'option']);
      expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false']);
    });

    it('keyboard: ArrowDown moves the active option, Space toggles it into the selection', async () => {
      const fixture = await render();
      const lb = q(fixture, '[ngListbox]');
      const options = qq(fixture, '[ngOption]');
      options[0].focus();
      lb.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      key(options[0], 'ArrowDown');
      key(options[0], 'ArrowDown');
      await fixture.whenStable();
      expect(options[2].getAttribute('tabindex')).toBe('0'); // roving focus moved to "Cherry"
      key(options[2], ' ');
      await fixture.whenStable();
      expect(fixture.componentInstance.selectedFruits()).toContain('Cherry');
      expect(options[2].getAttribute('aria-selected')).toBe('true');
    });
  });
});
