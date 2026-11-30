import { ChangeDetectionStrategy, Component, linkedSignal, signal } from '@angular/core';

export interface ShippingOption {
  id: string;
  label: string;
}

export const DOMESTIC: ShippingOption[] = [
  { id: 'std', label: 'Standard' },
  { id: 'exp', label: 'Express' },
];

export const INTERNATIONAL: ShippingOption[] = [
  { id: 'intl', label: 'International economy' },
  { id: 'exp', label: 'Express' },
];

/**
 * linkedSignal (v19 developer preview, stable in v20):
 * a WritableSignal whose value is *reset* by a reactive computation whenever its source changes,
 * but can also be set/updated manually in between (unlike computed()).
 */
@Component({
  selector: 'app-linked-signal-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>linkedSignal</h2>

      <div class="card">
        <strong>Region:</strong>
        <button (click)="setRegion('domestic')">Domestic</button>
        <button (click)="setRegion('international')">International</button>
      </div>

      <div class="card">
        <h3>1. Shorthand - always resets to the first option</h3>
        @for (o of options(); track o.id) {
          <button (click)="selectedShorthand.set(o)" [class.active]="selectedShorthand().id === o.id">
            {{ o.label }}
          </button>
        }
        <p>Selected: <span data-testid="shorthand">{{ selectedShorthand().label }}</span></p>
      </div>

      <div class="card">
        <h3>2. source + computation(previous) - keeps the selection if it still exists</h3>
        @for (o of options(); track o.id) {
          <button (click)="selectedSmart.set(o)" [class.active]="selectedSmart().id === o.id">
            {{ o.label }}
          </button>
        }
        <p>Selected: <span data-testid="smart">{{ selectedSmart().label }}</span></p>
      </div>

      <div class="card">
        <h3>3. Pagination reset when the query changes</h3>
        <input #q placeholder="search" [value]="query()" (input)="query.set(q.value)" />
        <button (click)="page.set(page() + 1)">Next page</button>
        <p>Page: <span data-testid="page">{{ page() }}</span></p>
      </div>
    </section>
  `,
})
export class LinkedSignalDemo {
  readonly options = signal<ShippingOption[]>(DOMESTIC);

  /** Shorthand form: linkedSignal(computation). Resets whenever options() changes. */
  readonly selectedShorthand = linkedSignal(() => this.options()[0]);

  /** Long form: { source, computation(source, previous) } - previous holds { source, value }. */
  readonly selectedSmart = linkedSignal<ShippingOption[], ShippingOption>({
    source: this.options,
    computation: (newOptions, previous) =>
      newOptions.find((o) => o.id === previous?.value.id) ?? newOptions[0],
  });

  readonly query = signal('');
  /** Writable page number that resets to 1 every time the query changes. */
  readonly page = linkedSignal({ source: this.query, computation: () => 1 });

  setRegion(region: 'domestic' | 'international') {
    this.options.set(region === 'domestic' ? DOMESTIC : INTERNATIONAL);
  }
}
