import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';

/** RFC 7807/9457 ProblemDetails as produced by ASP.NET Core. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

export interface ValidationProblemDetails extends ProblemDetails {
  errors: Record<string, string[]>;
}

export function isValidationProblem(err: unknown): err is HttpErrorResponse & { error: ValidationProblemDetails } {
  return (
    err instanceof HttpErrorResponse &&
    err.status === 400 &&
    !!err.error &&
    typeof err.error === 'object' &&
    typeof (err.error as ValidationProblemDetails).errors === 'object'
  );
}

/**
 * Resolve an ASP.NET error key to a control:
 *   "email" / "Email"            -> form.get('email')        (case-insensitive; MVC uses PascalCase, minimal APIs often camelCase)
 *   "Address.Street"             -> form.get('address.street')
 *   "Items[0].Name"              -> form.get('items.0.name')
 *   "$.age" (System.Text.Json)   -> form.get('age')
 */
export function findControl(form: AbstractControl, key: string): AbstractControl | null {
  const path = key.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  if (path.length === 0) return null;
  let current: AbstractControl | null = form;
  for (const segment of path) {
    if (!current) return null;
    const children = (current as FormGroup).controls as Record<string, AbstractControl> | AbstractControl[] | undefined;
    if (!children) return null;
    const names = Object.keys(children);
    const match = names.find(n => n.toLowerCase() === segment.toLowerCase());
    current = match !== undefined ? (children as Record<string, AbstractControl>)[match] : null;
  }
  return current;
}

/**
 * Puts server messages on the matching controls as `{ server: 'msg1 msg2' }` and marks them touched.
 * Messages whose key doesn't map to a control (including the model-level key "") are returned and
 * also set on the form itself as `{ server: [...] }`.
 *
 * The `server` error disappears automatically when the user edits the control, because Angular
 * recomputes `errors` from the control's validators on the next value change.
 */
export function applyServerErrors(form: FormGroup, problem: ValidationProblemDetails): string[] {
  const formLevel: string[] = [];
  for (const [key, messages] of Object.entries(problem.errors ?? {})) {
    const control = key ? findControl(form, key) : null;
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), server: messages.join(' ') });
      control.markAsTouched();
    } else {
      formLevel.push(...messages);
    }
  }
  if (formLevel.length) form.setErrors({ ...(form.errors ?? {}), server: formLevel });
  return formLevel;
}
