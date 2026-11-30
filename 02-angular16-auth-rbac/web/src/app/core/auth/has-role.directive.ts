import { Directive, Input, OnDestroy, OnInit, TemplateRef, ViewContainerRef, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Structural directive: renders its template only if the current user has ANY of the given roles.
 *
 *   <a *hasRole="'Admin'" routerLink="/admin">Admin</a>
 *   <button *hasRole="['Manager','Admin']; else readOnly">Approve</button>
 *
 * Hiding UI is cosmetic; the API still enforces the role (see docs/02-guards-rbac.md).
 */
@Directive({ selector: '[hasRole]', standalone: true })
export class HasRoleDirective implements OnInit, OnDestroy {
  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  private roles: string[] = [];
  private elseTpl: TemplateRef<unknown> | null = null;
  private shown: 'then' | 'else' | null = null;
  private sub?: Subscription;

  @Input() set hasRole(value: string | string[] | null | undefined) {
    this.roles = value == null ? [] : Array.isArray(value) ? value : [value];
    this.render();
  }

  @Input() set hasRoleElse(tpl: TemplateRef<unknown> | null) {
    this.elseTpl = tpl;
    this.shown = null; // force re-render
    this.render();
  }

  ngOnInit(): void {
    // React to login / logout / refresh (roles may change on refresh).
    this.sub = this.auth.user$.subscribe(() => this.render());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private render(): void {
    const allowed = this.auth.isLoggedIn() && this.roles.length > 0 && this.auth.hasAnyRole(this.roles);
    const next = allowed ? 'then' : 'else';
    if (next === this.shown) return;
    this.vcr.clear();
    if (allowed) this.vcr.createEmbeddedView(this.tpl);
    else if (this.elseTpl) this.vcr.createEmbeddedView(this.elseTpl);
    this.shown = next;
  }
}
