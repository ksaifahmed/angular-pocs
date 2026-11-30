import { Component, computed, input } from '@angular/core';

/**
 * A "heavy" standalone component. Because it is ONLY referenced inside @defer blocks,
 * the compiler moves it (and its dependencies) into a separate lazy chunk.
 */
@Component({
  selector: 'app-heavy-chart',
  standalone: true,
  template: `
    <div class="chart">
      <strong>{{ label() }}</strong>
      @for (bar of bars(); track $index) {
        <div class="bar" [style.width.%]="bar">{{ bar }}%</div>
      }
    </div>
  `,
  styles: `.bar { background: #6b8cff; color: #fff; margin: 2px 0; font-size: .7rem; padding: 0 4px; }`,
})
export class HeavyChartComponent {
  readonly label = input('Chart');
  readonly bars = computed(() => [35, 80, 55, 95, 20]);
}
