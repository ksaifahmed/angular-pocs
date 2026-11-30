import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

interface Profile {
  name: string;
  email?: string;
}

/**
 * Template expression additions:
 * - v18.1 / stable v19: `@let`
 * - v19.0: `typeof`
 * - v19.2: untagged template literals  {{ `Hi ${name}` }}
 * - v20.0: exponentiation `**`, `in`, `void`, tagged template literals
 */
@Component({
  selector: 'app-template-syntax-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo">
      <h2>Template syntax</h2>

      @let fullName = first() + ' ' + last();
      @let total = price() * qty();

      <div class="card">
        <p>&#64;let: <span data-testid="let">{{ fullName }} owes {{ total }}</span></p>
        <p>template literal: <span data-testid="literal">{{ \`Hello, \${fullName}!\` }}</span></p>
        <p>tagged template literal: <span data-testid="tagged">{{ shout\`hi \${first()}\` }}</span></p>
        <p>exponentiation: <span data-testid="pow">{{ base() }} ** {{ exp() }} = {{ base() ** exp() }}</span></p>
        <p>in: <span data-testid="in">{{ 'email' in profile() ? 'has email' : 'no email' }}</span></p>
        <p>typeof: <span data-testid="typeof">{{ typeof qty() }}</span></p>
        <p [class]="\`badge badge-\${qty() > 2 ? 'many' : 'few'}\`" data-testid="class-literal">class from literal</p>
      </div>

      <div class="card">
        <button (click)="exp.set(exp() + 1)">exp + 1</button>
        <button (click)="qty.set(qty() + 1)">qty + 1</button>
        <button (click)="toggleEmail()">toggle email</button>
        <!-- void: discard the handler's return value. Without void, the returned false would call
             preventDefault() and the checkbox could never be ticked. -->
        <label><input type="checkbox" data-testid="void-checkbox" (click)="void track('checkbox')" /> void handler</label>
        <p>tracked: <span data-testid="tracked">{{ tracked().join(', ') }}</span></p>
      </div>
    </section>
  `,
})
export class TemplateSyntaxDemo {
  readonly first = signal('Ada');
  readonly last = signal('Lovelace');
  readonly price = signal(10);
  readonly qty = signal(2);
  readonly base = signal(2);
  readonly exp = signal(10);
  readonly profile = signal<Profile>({ name: 'Ada', email: 'ada@example.com' });
  readonly tracked = signal<string[]>([]);

  /** Used as a template literal tag. */
  shout(strings: TemplateStringsArray, ...values: unknown[]): string {
    return strings.reduce((acc, s, i) => acc + s + (i < values.length ? String(values[i]) : ''), '').toUpperCase();
  }

  toggleEmail() {
    this.profile.update((p) => (p.email ? { name: p.name } : { ...p, email: 'ada@example.com' }));
  }

  /** Returns false on purpose - with `void` in the template the value is discarded. */
  track(what: string): boolean {
    this.tracked.update((t) => [...t, what]);
    return false;
  }
}
