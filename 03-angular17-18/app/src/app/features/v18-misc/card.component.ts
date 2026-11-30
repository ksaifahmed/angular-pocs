import { Component } from '@angular/core';

/**
 * v18: <ng-content> FALLBACK content. Whatever is placed between <ng-content> tags is rendered
 * only when nothing is projected into that slot.
 * (Before v18 you needed a wrapper + :empty CSS or a @ContentChild check to show defaults.)
 */
@Component({
  selector: 'app-card',
  standalone: true,
  template: `
    <article class="card">
      <header class="card-header">
        <ng-content select="[cardTitle]">Default title</ng-content>
      </header>
      <div class="card-body">
        <ng-content>Nothing to show.</ng-content>
      </div>
      <footer class="card-footer">
        <ng-content select="[cardFooter]"><small>Default footer &copy; POC</small></ng-content>
      </footer>
    </article>
  `,
})
export class CardComponent {}
