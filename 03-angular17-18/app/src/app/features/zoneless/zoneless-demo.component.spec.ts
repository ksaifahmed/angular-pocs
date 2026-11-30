import { NgZone, provideExperimentalZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ZonelessDemoComponent } from './zoneless-demo.component';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('ZonelessDemoComponent with provideExperimentalZonelessChangeDetection()', () => {
  let fixture: ComponentFixture<ZonelessDemoComponent>;
  let component: ZonelessDemoComponent;
  let el: HTMLElement;
  const text = (selector: string) => el.querySelector(selector)?.textContent?.trim();

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ZonelessDemoComponent],
      providers: [provideExperimentalZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(ZonelessDemoComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    // zoneless-friendly testing: let Angular's scheduler render, instead of calling detectChanges() everywhere
    await fixture.whenStable();
  });

  afterEach(() => component.stopTicking());

  it('runs without a real NgZone (NoopNgZone)', () => {
    expect(TestBed.inject(NgZone) instanceof NgZone).toBeFalse();
    expect(text('.ticks')).toBe('0');
  });

  it('signal updates from setInterval are rendered automatically (no detectChanges call)', async () => {
    component.startTicking(10);
    await wait(80);
    await fixture.whenStable();
    expect(component.ticks()).toBeGreaterThan(0);
    expect(text('.ticks')).toBe(String(component.ticks()));
  });

  it('a template (click) listener schedules change detection', async () => {
    (el.querySelector('.toggle') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(text('.toggle')).toBe('Stop ticking');
  });

  it('a plain field mutated in setTimeout is NOT rendered (this is what breaks without zone.js)', async () => {
    (el.querySelector('.bump-plain') as HTMLButtonElement).click();
    await fixture.whenStable(); // CD for the click itself runs here
    await wait(60); // the setTimeout fires and increments the field
    await fixture.whenStable();
    expect(component.plainCounter).toBe(1);
    expect(text('.plain')).toBe('0'); // stale view
  });

  it('markForCheck() after mutating a plain field fixes it', async () => {
    (el.querySelector('.bump-marked') as HTMLButtonElement).click();
    await wait(60);
    await fixture.whenStable();
    expect(text('.marked')).toBe('1');
  });

  it('async/await results written to a signal render', async () => {
    (el.querySelector('.load') as HTMLButtonElement).click();
    await wait(120);
    await fixture.whenStable();
    expect(text('.async-result')).toContain('loaded at tick');
  });
});

describe('ZonelessDemoComponent with zone.js (contrast)', () => {
  it('the SAME plain-field setTimeout IS rendered when zone.js drives change detection', async () => {
    TestBed.configureTestingModule({ imports: [ZonelessDemoComponent] });
    const fixture = TestBed.createComponent(ZonelessDemoComponent);
    fixture.autoDetectChanges(true); // zone-based: run CD whenever the zone becomes stable
    const el: HTMLElement = fixture.nativeElement;
    expect(TestBed.inject(NgZone) instanceof NgZone).toBeTrue();

    (el.querySelector('.bump-plain') as HTMLButtonElement).click();
    await wait(60);
    await fixture.whenStable();
    expect(el.querySelector('.plain')?.textContent?.trim()).toBe('1');
  });
});
