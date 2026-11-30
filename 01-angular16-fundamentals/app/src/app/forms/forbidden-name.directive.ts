import { Directive, Input } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';
import { forbiddenNameValidator } from './validators';

/**
 * Template-driven forms cannot take a ValidatorFn directly, so we wrap the same
 * function in a directive registered under NG_VALIDATORS.
 * Usage: <input ngModel appForbiddenName="bob">
 */
@Directive({
  selector: '[appForbiddenName]',
  standalone: true,
  providers: [{ provide: NG_VALIDATORS, useExisting: ForbiddenNameDirective, multi: true }],
})
export class ForbiddenNameDirective implements Validator {
  @Input('appForbiddenName') forbiddenName = '';

  validate(control: AbstractControl): ValidationErrors | null {
    return this.forbiddenName ? forbiddenNameValidator(new RegExp(this.forbiddenName, 'i'))(control) : null;
  }
}
