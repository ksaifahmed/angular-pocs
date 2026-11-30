import { Component, ElementRef, computed, contentChild, contentChildren } from '@angular/core';
import { CounterComponent } from './counter.component';

/**
 * Signal-based CONTENT queries (17.2, developer preview):
 *  - contentChild('ref')                -> Signal<ElementRef | undefined>
 *  - contentChildren(CounterComponent)  -> Signal<readonly CounterComponent[]>
 * No ngAfterContentInit needed to read them: derive with computed()/effect().
 */
@Component({
  selector: 'app-panel',
  standalone: true,
  template: `
    <div class="panel">
      <p class="panel-info">
        projected title: <b class="projected-title">{{ titleText() }}</b>,
        projected counters: <b class="projected-count">{{ counters().length }}</b>
      </p>
      <ng-content select="[panelTitle]" />
      <ng-content />
    </div>
  `,
})
export class PanelComponent {
  readonly title = contentChild<ElementRef<HTMLElement>>('panelTitle');
  readonly counters = contentChildren(CounterComponent);
  readonly titleText = computed(() => this.title()?.nativeElement.textContent?.trim() ?? '(none)');
}
