import { Directive, input } from '@angular/core';

/**
 * Host bindings via the `host` metadata (preferred over @HostBinding/@HostListener in the v20 style guide).
 * With `typeCheckHostBindings: true` (v20 compiler option, see tsconfig.json) these expressions are
 * type-checked like template expressions - e.g. a typo such as 'isActve()' fails the build.
 */
@Directive({
  selector: '[appHighlight]',
  host: {
    '[class.highlighted]': 'appHighlight()',
    '[attr.aria-pressed]': 'appHighlight()',
    '(click)': 'onClick($event)',
  },
})
export class Highlight {
  readonly appHighlight = input(false);
  clicks = 0;
  lastButton = -1;

  onClick(event: MouseEvent) {
    this.clicks++;
    this.lastButton = event.button;
  }
}
