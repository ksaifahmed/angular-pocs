import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlFlowComponent } from './control-flow.component';

describe('ControlFlowComponent (@if / @for / @switch)', () => {
  let fixture: ComponentFixture<ControlFlowComponent>;
  let component: ControlFlowComponent;
  let el: HTMLElement;

  const text = (selector: string) => el.querySelector(selector)?.textContent?.trim();

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ControlFlowComponent] }).compileComponents();
    fixture = TestBed.createComponent(ControlFlowComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  describe('@if / @else if / @else', () => {
    it('renders the @if branch when logged out', () => {
      expect(text('#if-demo .status')).toBe('Please log in.');
    });

    it('renders the @else branch when logged in as a non-admin', () => {
      component.toggleLogin();
      fixture.detectChanges();
      expect(text('#if-demo .status')).toBe('Welcome, viewer.');
    });

    it('renders the @else if branch for admin', () => {
      component.toggleLogin();
      component.role.set('admin');
      fixture.detectChanges();
      expect(text('#if-demo .status')).toBe('Welcome, administrator.');
      // only ONE branch is ever in the DOM
      expect(el.querySelectorAll('#if-demo .status').length).toBe(1);
    });

    it('supports `as` aliasing and falls through to @else on a falsy value (0)', () => {
      expect(text('#if-demo .remaining')).toBe('2 task(s) remaining');
      component.toggle(2);
      component.toggle(3);
      fixture.detectChanges();
      expect(text('#if-demo .remaining')).toBe('All done!');
    });
  });

  describe('@switch', () => {
    const cases: [ReturnType<ControlFlowComponent['role']>, string][] = [
      ['admin', 'Full access'],
      ['editor', 'Can edit content'],
      ['viewer', 'Read-only'],
      ['guest', 'No access'], // @default
    ];
    cases.forEach(([role, expected]) => {
      it(`renders "${expected}" for role ${role}`, () => {
        component.role.set(role);
        fixture.detectChanges();
        expect(text('#switch-demo .perm')).toBe(expected);
        expect(el.querySelectorAll('#switch-demo .perm').length).toBe(1);
      });
    });
  });

  describe('@for', () => {
    it('renders one row per item with $index / $count / $first / $last', () => {
      const rows = el.querySelectorAll<HTMLLIElement>('#for-demo li.todo');
      expect(rows.length).toBe(3);
      expect(rows[0].textContent).toContain('1/3');
      expect(rows[0].classList).toContain('first');
      expect(rows[2].classList).toContain('last');
    });

    it('renders @empty when the collection is empty', () => {
      component.clear();
      fixture.detectChanges();
      expect(el.querySelectorAll('#for-demo li.todo').length).toBe(0);
      expect(text('#for-demo li.empty')).toContain('Nothing to do');
    });

    it('track todo.id keeps the SAME DOM nodes when the list is reordered', () => {
      const before = el.querySelector('#for-demo li[data-id="1"]');
      component.reverse();
      fixture.detectChanges();
      const rows = el.querySelectorAll('#for-demo li.todo');
      expect(rows[2].getAttribute('data-id')).toBe('1');
      expect(rows[2]).toBe(before!); // moved, not re-created
    });

    it('track todo.id keeps the DOM node when an item is replaced by a new object with the same id', () => {
      const before = el.querySelector('#for-demo li[data-id="2"]');
      component.toggle(2); // immutable update -> new object reference
      fixture.detectChanges();
      expect(el.querySelector('#for-demo li[data-id="2"]')).toBe(before!);
    });

    it('adds new rows', () => {
      component.add('Extra');
      fixture.detectChanges();
      const rows = el.querySelectorAll('#for-demo li.todo');
      expect(rows.length).toBe(4);
      expect(rows[3].textContent).toContain('4/4');
      expect(rows[3].textContent).toContain('Extra');
    });
  });

  describe('legacy (*ngIf/*ngFor/ngSwitch) vs migrated (@if/@for/@switch)', () => {
    const normalized = (selector: string) =>
      (el.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();

    it('both render identical text for the same inputs', () => {
      expect(normalized('app-migrated-control-flow')).toBe(normalized('app-legacy-control-flow'));
      component.toggleLogin();
      component.role.set('editor');
      component.clear();
      fixture.detectChanges();
      expect(normalized('app-legacy-control-flow')).toContain('Welcome, editor.');
      expect(normalized('app-migrated-control-flow')).toBe(normalized('app-legacy-control-flow'));
    });
  });
});
