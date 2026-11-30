import { Component, signal } from '@angular/core';
import { HeavyChartComponent } from './heavy-chart.component';

/**
 * v17 deferrable views (@defer). Developer preview in v17, stable in v18.
 * Dependencies used only inside @defer must be standalone and not referenced elsewhere in this file
 * (other than in `imports`) — then they are code-split automatically.
 */
@Component({
  selector: 'app-defer-demo',
  standalone: true,
  imports: [HeavyChartComponent],
  templateUrl: './defer-demo.component.html',
})
export class DeferDemoComponent {
  readonly showChart = signal(false);
}
