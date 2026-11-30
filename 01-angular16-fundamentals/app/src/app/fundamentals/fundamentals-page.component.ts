import { NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ChildCardComponent } from './child-card.component';
import { CounterButtonsComponent, CounterDisplayComponent } from './counter-siblings.component';
import { DestroyRefDemoComponent } from './destroy-ref-demo.component';
import { LegacyGreetingModule } from './legacy-module/legacy-greeting.module';
import { LifecycleDemoComponent } from './lifecycle-demo.component';
import { LifecycleLogService } from './lifecycle-log.service';

@Component({
  selector: 'app-fundamentals-page',
  standalone: true,
  imports: [
    NgIf,
    NgFor,
    ChildCardComponent,
    LifecycleDemoComponent,
    CounterButtonsComponent,
    CounterDisplayComponent,
    DestroyRefDemoComponent,
    LegacyGreetingModule, // NgModule imported into a standalone component
  ],
  template: `
    <h2>1. Fundamentals</h2>

    <section>
      <h3>Data binding</h3>
      <!-- property binding [value], event binding (input), interpolation -->
      <input class="name-input" [value]="name" (input)="onNameInput($event)" />
      <p class="greeting">Hello, {{ name }}! ({{ name.length }} chars)</p>
      <button type="button" [disabled]="!name" (click)="name = ''">Clear</button>
    </section>

    <section>
      <h3>&#64;Input / &#64;Output</h3>
      <p class="parent-total">Parent total: {{ total }}</p>
      <app-child-card title="Child A" [count]="total" (increment)="onIncrement($event)"></app-child-card>
      <app-child-card title="Child B" [count]="total" [step]="5" highlighted (increment)="onIncrement($event)"></app-child-card>
    </section>

    <section>
      <h3>Shared service (siblings)</h3>
      <app-counter-buttons></app-counter-buttons>
      <app-counter-display></app-counter-display>
    </section>

    <section>
      <h3>Lifecycle hooks</h3>
      <button type="button" class="toggle-lc" (click)="showLifecycle = !showLifecycle">
        {{ showLifecycle ? 'Destroy' : 'Create' }} child
      </button>
      <button type="button" class="change-lc" (click)="lifecycleValue = lifecycleValue + '!'">Change input</button>
      <button type="button" (click)="log.clear()">Clear log</button>
      <app-lifecycle-demo *ngIf="showLifecycle" [value]="lifecycleValue"></app-lifecycle-demo>
      <ol class="log">
        <li *ngFor="let e of log.entries">{{ e }}</li>
      </ol>
    </section>

    <section>
      <h3>DestroyRef / takeUntilDestroyed</h3>
      <button type="button" (click)="showTicker = !showTicker">{{ showTicker ? 'Destroy' : 'Create' }} ticker</button>
      <app-destroy-ref-demo *ngIf="showTicker"></app-destroy-ref-demo>
    </section>

    <section>
      <h3>Standalone vs NgModule</h3>
      <app-legacy-greeting [name]="name || 'world'"></app-legacy-greeting>
    </section>
  `,
})
export class FundamentalsPageComponent {
  readonly log = inject(LifecycleLogService);
  name = 'Angular';
  total = 0;
  showLifecycle = true;
  lifecycleValue = 'hi';
  showTicker = true;

  onNameInput(event: Event): void {
    this.name = (event.target as HTMLInputElement).value;
  }

  onIncrement(by: number): void {
    this.total += by;
  }
}
