import { Component, signal } from '@angular/core';

export type Shape = { kind: 'circle'; r: number } | { kind: 'square'; side: number };

export class ApiError extends Error {}

@Component({
  selector: 'app-boom',
  template: `{{ explode() }}`,
})
export class Boom {
  explode(): string {
    throw new Error('Boom component failed to render');
  }
}

@Component({
  selector: 'app-template-syntax-demo',
  imports: [Boom],
  templateUrl: './template-syntax-demo.html',
})
export class TemplateSyntaxDemo {
  readonly base = signal(['angular', 'vitest']);
  readonly extra = signal(['aria', 'forms']);
  readonly user = signal({ name: 'Ada', role: 'admin' });
  readonly shape = signal<Shape>({ kind: 'circle', r: 2 });
  readonly failure = signal<unknown>(new ApiError('Not found'));
  readonly showBoom = signal(false);
  /** Templates can only see component members, so expose the class for `instanceof`. */
  protected readonly ApiError = ApiError;
  readonly n = signal(3);
  readonly words = signal(['a', 'signal', 'is', 'reactive']);

  toggleShape() {
    this.shape.update((s) => (s.kind === 'circle' ? { kind: 'square', side: 3 } : { kind: 'circle', r: 2 }));
  }
}
