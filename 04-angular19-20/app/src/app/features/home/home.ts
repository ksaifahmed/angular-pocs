import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEMOS } from '../../app.routes';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>What is new in Angular 19 and 20</h2>
      <p>One route per feature group. Docs live in <code>docs/</code> next to this app.</p>
      <ul>
        @for (d of demos; track d.path) {
          <li><a [routerLink]="['/', d.path]">{{ d.label }}</a> (v{{ d.version }})</li>
        }
      </ul>
    </section>
  `,
})
export class Home {
  protected readonly demos = DEMOS;
}
