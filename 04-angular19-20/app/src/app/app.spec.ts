import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { DEMOS, routes } from './app.routes';

describe('App shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter(routes)],
    });
  });

  it('renders one nav link per demo route', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
    ) as HTMLAnchorElement[];
    expect(links.length).toBe(DEMOS.length);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(DEMOS.map((d) => '/' + d.path));
  });

  it('every demo has a lazy route', () => {
    for (const d of DEMOS) {
      const r = routes.find((x) => x.path === d.path);
      expect(r?.loadComponent).withContext(d.path).toBeDefined();
    }
  });
});
