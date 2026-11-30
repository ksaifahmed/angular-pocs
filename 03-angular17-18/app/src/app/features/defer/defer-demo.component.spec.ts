import { ComponentFixture, DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { DeferDemoComponent } from './defer-demo.component';

describe('DeferDemoComponent (@defer)', () => {
  describe('with DeferBlockBehavior.Manual', () => {
    let fixture: ComponentFixture<DeferDemoComponent>;
    let el: HTMLElement;

    beforeEach(async () => {
      TestBed.configureTestingModule({
        imports: [DeferDemoComponent],
        deferBlockBehavior: DeferBlockBehavior.Manual,
      });
      fixture = TestBed.createComponent(DeferDemoComponent);
      el = fixture.nativeElement;
      fixture.detectChanges();
    });

    it('finds all five @defer blocks', async () => {
      const blocks = await fixture.getDeferBlocks();
      expect(blocks.length).toBe(5);
    });

    it('starts in the @placeholder state (triggers never fire in Manual mode)', () => {
      expect(el.querySelector('#interaction .placeholder')?.textContent).toContain('Click me');
      expect(el.querySelector('#interaction app-heavy-chart')).toBeNull();
      // even clicking the trigger does nothing in Manual mode
      (el.querySelector('#interaction .placeholder') as HTMLElement).click();
      fixture.detectChanges();
      expect(el.querySelector('#interaction app-heavy-chart')).toBeNull();
    });

    it('walks placeholder -> loading -> complete', async () => {
      const [interactionBlock] = await fixture.getDeferBlocks();

      await interactionBlock.render(DeferBlockState.Placeholder);
      expect(el.querySelector('#interaction .placeholder')).not.toBeNull();

      await interactionBlock.render(DeferBlockState.Loading);
      expect(el.querySelector('#interaction .loading')?.textContent).toContain('Loading');
      expect(el.querySelector('#interaction .placeholder')).toBeNull();

      await interactionBlock.render(DeferBlockState.Complete);
      expect(el.querySelector('#interaction .loading')).toBeNull();
      const chart = el.querySelector('#interaction app-heavy-chart');
      expect(chart).not.toBeNull();
      expect(chart!.textContent).toContain('interaction');
      expect(chart!.querySelectorAll('.bar').length).toBe(5);
    });

    it('renders the @error block', async () => {
      const [interactionBlock] = await fixture.getDeferBlocks();
      await interactionBlock.render(DeferBlockState.Error);
      expect(el.querySelector('#interaction .error')?.textContent).toContain('Failed to load');
    });

    it('can complete the viewport block independently of the others', async () => {
      const blocks = await fixture.getDeferBlocks();
      await blocks[4].render(DeferBlockState.Complete);
      expect(el.querySelector('#viewport app-heavy-chart')?.textContent).toContain('viewport');
      expect(el.querySelector('#timer app-heavy-chart')).toBeNull();
    });
  });

  describe('with the default DeferBlockBehavior.Playthrough', () => {
    it('a `when` condition loads the real lazy chunk and renders the main content', async () => {
      TestBed.configureTestingModule({ imports: [DeferDemoComponent] });
      const fixture = TestBed.createComponent(DeferDemoComponent);
      const el: HTMLElement = fixture.nativeElement;
      fixture.detectChanges();
      expect(el.querySelector('#when app-heavy-chart')).toBeNull();

      fixture.componentInstance.showChart.set(true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(el.querySelector('#when app-heavy-chart')?.textContent).toContain('when / interaction(ref)');
    });
  });
});
