import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LegacyGreetingComponent } from './legacy-greeting.component';

/**
 * NgModule-based feature. Standalone components can import NgModules directly
 * (interop works both ways: NgModules can also import standalone components).
 */
@NgModule({
  declarations: [LegacyGreetingComponent],
  imports: [CommonModule],
  exports: [LegacyGreetingComponent],
})
export class LegacyGreetingModule {}
