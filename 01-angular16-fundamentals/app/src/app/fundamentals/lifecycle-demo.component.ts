import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, inject } from '@angular/core';
import { LifecycleLogService } from './lifecycle-log.service';

/**
 * Logs the three most-asked lifecycle hooks.
 * Order on creation: constructor -> ngOnChanges (only if it has bound inputs) -> ngOnInit.
 * On every input change: ngOnChanges. On removal: ngOnDestroy.
 */
@Component({
  selector: 'app-lifecycle-demo',
  standalone: true,
  template: `<p>Lifecycle child shows: <strong>{{ value }}</strong></p>`,
})
export class LifecycleDemoComponent implements OnChanges, OnInit, OnDestroy {
  @Input() value = '';

  private readonly logger = inject(LifecycleLogService);

  constructor() {
    this.logger.log('constructor');
  }

  ngOnChanges(changes: SimpleChanges): void {
    const c = changes['value'];
    if (c) {
      this.logger.log(
        `ngOnChanges value: ${JSON.stringify(c.previousValue)} -> ${JSON.stringify(c.currentValue)} (first: ${c.firstChange})`
      );
    }
  }

  ngOnInit(): void {
    this.logger.log('ngOnInit');
  }

  ngOnDestroy(): void {
    this.logger.log('ngOnDestroy');
  }
}
