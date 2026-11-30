import { Component, signal } from '@angular/core';
import { Listbox, Option } from '@angular/aria/listbox';
import { Tab, TabContent, TabList, TabPanel, Tabs } from '@angular/aria/tabs';

/**
 * Angular Aria = headless, accessible directives (developer preview in v21, stable in v22).
 * They add roles, aria-* attributes, keyboard navigation and focus management; YOU own markup + styles.
 */
@Component({
  selector: 'app-aria-demo',
  imports: [Tabs, TabList, Tab, TabPanel, TabContent, Listbox, Option],
  templateUrl: './aria-demo.html',
  styleUrl: './aria-demo.scss',
})
export class AriaDemo {
  readonly selectedTab = signal<string | undefined>('overview');

  readonly fruits = ['Apple', 'Banana', 'Cherry', 'Durian'];
  /** Listbox value is always an array (single or multi selection). */
  readonly selectedFruits = signal<string[]>(['Banana']);
}
