import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ControlEvent,
  FormControl,
  FormGroup,
  FormResetEvent,
  FormSubmittedEvent,
  PristineChangeEvent,
  ReactiveFormsModule,
  StatusChangeEvent,
  TouchedChangeEvent,
  ValueChangeEvent,
  Validators,
} from '@angular/forms';
import { CardComponent } from './card.component';

/** Turns a unified ControlEvent into a log line. */
export function describeControlEvent(event: ControlEvent): string {
  if (event instanceof ValueChangeEvent) return `value: ${JSON.stringify(event.value)}`;
  if (event instanceof StatusChangeEvent) return `status: ${event.status}`;
  if (event instanceof TouchedChangeEvent) return `touched: ${event.touched}`;
  if (event instanceof PristineChangeEvent) return `pristine: ${event.pristine}`;
  if (event instanceof FormSubmittedEvent) return 'submitted';
  if (event instanceof FormResetEvent) return 'reset';
  return 'unknown event';
}

/**
 * v18 grab-bag:
 *  - ng-content fallback content (see CardComponent)
 *  - AbstractControl.events: ONE observable of ValueChangeEvent | StatusChangeEvent | TouchedChangeEvent |
 *    PristineChangeEvent | FormSubmittedEvent | FormResetEvent (previously touched/pristine had no observable at all)
 *  - @let template variables (18.1, developer preview)
 */
@Component({
  selector: 'app-v18-misc',
  standalone: true,
  imports: [CardComponent, ReactiveFormsModule],
  templateUrl: './v18-misc.component.html',
})
export class V18MiscComponent {
  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  });
  readonly events = signal<string[]>([]);

  // @let demo data
  readonly user = signal({ first: 'Ada', last: 'Lovelace', orders: [12.5, 30, 7.25] });

  constructor() {
    this.form.events.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((e) => {
      const origin = e.source === this.form ? 'form' : 'email';
      this.events.update((list) => [...list, `[${origin}] ${describeControlEvent(e)}`]);
    });
  }

  onSubmit() {
    // with [formGroup] + (ngSubmit), FormGroupDirective emits FormSubmittedEvent on form.events
  }

  clearLog() {
    this.events.set([]);
  }
}
