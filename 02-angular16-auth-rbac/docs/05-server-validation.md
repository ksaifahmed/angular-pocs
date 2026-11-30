# 05 - Server-side validation: ValidationProblemDetails -> reactive forms

## What

ASP.NET Core reports validation failures as **RFC 9457 (formerly 7807) Problem Details** with an `errors` dictionary:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "displayName": ["Display name is required."],
    "email": ["This email is already registered."],
    "age": ["Age must be between 18 and 120."],
    "": ["Display name and email local part must differ."]
  }
}
```

The SPA maps each key onto the matching reactive-form control as an error `{ server: '...' }`, so the same template
code shows client and server messages; keys that don't match a control (and the model-level key `""`) are shown as
form-level errors.

## Why validate on the server if the client already does?

- The client can be bypassed (DevTools, curl, a bug, an old cached bundle). The server is the source of truth.
- Some rules need server knowledge: uniqueness ("email already registered"), permissions, current DB state.
- Client validation is for **fast feedback**; server validation is for **correctness and security**. Keep messages
  consistent by letting the server's messages win when they arrive.

## API - `api/Endpoints/ProfileEndpoints.cs`

```csharp
app.MapPost("/api/profile", (ProfileRequest req, ClaimsPrincipal user) =>
{
    var errors = Validate(req);   // Dictionary<string, string[]>
    if (errors.Count > 0) return Results.ValidationProblem(errors);   // 400 application/problem+json
    return Results.Ok(new { saved = true, by = user.Identity!.Name, profile = req });
}).RequireAuthorization();
```
Rules include server-only knowledge (`taken@example.com`), ranges, URL scheme, and a cross-field rule reported under
`""` (ASP.NET's convention for model-level errors).

Options on the .NET side:
- Minimal APIs: manual (POC), FluentValidation + an endpoint filter, or .NET 10's built-in `builder.Services.AddValidation()` for DataAnnotations.
- Controllers with `[ApiController]`: invalid `ModelState` automatically returns `ValidationProblemDetails`
  (keys are the **PascalCase** property paths, e.g. `"Address.Street"`, `"Items[0].Name"`; JSON binding errors appear as `"$.age"`).

## Angular - `web/src/app/core/forms/server-validation.ts`

```ts
export function isValidationProblem(err: unknown): err is HttpErrorResponse & { error: ValidationProblemDetails } {
  return err instanceof HttpErrorResponse && err.status === 400 && !!err.error &&
         typeof err.error === 'object' && typeof (err.error as ValidationProblemDetails).errors === 'object';
}

/** "Email" -> email, "Address.Street" -> address.street, "Items[0].Name" -> items.0.name, "$.age" -> age */
export function findControl(form: AbstractControl, key: string): AbstractControl | null { ... case-insensitive walk ... }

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
```

Component - `web/src/app/features/profile/profile.component.ts`:
```ts
this.http.post(`${this.api}/api/profile`, this.form.getRawValue()).subscribe({
  next: () => { this.saved = true; this.form.markAsPristine(); },
  error: (err: unknown) => {
    if (isValidationProblem(err)) this.formErrors = applyServerErrors(this.form, err.error);
    else if (err instanceof HttpErrorResponse) this.formErrors = [`Request failed (${err.status}).`];
  },
});
```
Template:
```html
<small class="error field-error" data-field="email" *ngIf="errorText('email') as e">{{ e }}</small>
<ul class="error form-errors" *ngIf="formErrors.length"><li *ngFor="let e of formErrors">{{ e }}</li></ul>
```
The page has a "bypass client validation" checkbox so you can send obviously invalid data and watch the server errors
land on the controls. The component also implements `HasUnsavedChanges` for the `CanDeactivate` guard (doc 02).

## Pitfalls

- **Key casing**: MVC returns `"Email"`, minimal APIs whatever you wrote, Angular controls are usually camelCase -> match case-insensitively.
- **Nested paths**: translate `Items[0].Name` to `items.0.name` for `FormGroup.get()`.
- **Clearing server errors**: `setErrors()` is overwritten on the next value change (validators re-run), so the
  server message disappears as soon as the user edits the field - usually what you want. If not, write an async
  validator or keep errors in a separate map.
- **Don't forget form-level errors** (`""` key or unknown keys) - otherwise messages are silently dropped.
- **Global error interceptor**: must not swallow 400s; it rethrows and only handles 403/0/5xx.
- **`markAsTouched()`**: templates that show errors only for touched controls won't display server errors on untouched fields otherwise.
- **Error body type**: with `responseType: 'json'` (default) `err.error` is the parsed object; with `blob` see doc 04.

## Interview Q&A

**Q1. Why return `ValidationProblemDetails` rather than a custom error JSON?**
It's a standard (RFC 9457), built into ASP.NET Core (`Results.ValidationProblem`, `[ApiController]`), self-describing
(`type`, `title`, `status`, `traceId`), and clients can handle every endpoint the same way with one mapping function.

**Q2. How do you map server errors to a reactive form?**
For each `errors` key find the control (case-insensitive, nested paths), `setErrors({ server: msg })`, `markAsTouched()`;
collect unmatched keys as form-level errors. Show `errors.server` in the template next to client messages.

**Q3. What happens to the server error when the user fixes the field?**
The next `updateValueAndValidity()` recomputes errors from validators, removing `server`. Tested in
`server-validation.spec.ts`.

**Q4. Client and server rules drift apart - how do you manage that?**
Keep the server authoritative, keep client rules a *subset* for fast feedback, share constants (max lengths) via an
OpenAPI-generated client or a `/metadata` endpoint, and rely on the mapping so new server rules show up automatically.

**Q5. 400 vs 422?**
ASP.NET Core uses 400 for validation by default; some APIs use 422 Unprocessable Content for semantically invalid but
well-formed requests. Pick one and keep it consistent; the client check (`isValidationProblem`) keys off the body shape
as much as the status.

## Tests

- `web/src/app/core/forms/server-validation.spec.ts` - detection, case-insensitive mapping + touched, nested/indexed/`$.` keys,
  `""` and unknown keys -> form-level, client errors kept, server error cleared on edit.
- `web/src/app/features/profile/profile.component.spec.ts` - no API call while client-invalid, 400 -> messages on
  controls + form-level list, bypass mode, unsaved-changes flag.
- `api.Tests/FileAndValidationTests.cs` - 400 with `application/problem+json`, title, every field key, `""` key, valid 200.
