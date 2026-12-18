import { Component, DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { Constants } from '../class/constants';
import { AppTitleStrategy } from './app-title-strategy';
import { SeoService } from './seo.service';

@Component({ template: '', standalone: true })
class BlankComponent { }

describe('SeoService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'colors', title: 'Colors', data: { description: 'Color tools' }, component: BlankComponent },
          { path: 'hidden', title: 'Hidden', data: { noindex: true }, component: BlankComponent }
        ]),
        { provide: TitleStrategy, useExisting: AppTitleStrategy }
      ]
    });
    // Injecting the service starts tracking navigation.
    TestBed.inject(SeoService);
  });

  it('sets description, social tags and a query-free canonical from the route', async () => {
    await TestBed.inject(Router).navigateByUrl('/colors?c=ff0000');
    const meta = TestBed.inject(Meta);
    const canonical = TestBed.inject(DOCUMENT).head.querySelector('link[rel="canonical"]');

    expect(meta.getTag('name="description"')?.content).toBe('Color tools');
    expect(meta.getTag('name="robots"')?.content).toBe('index, follow');
    expect(meta.getTag('property="og:title"')?.content).toBe('Colors | Dev Designer Tool');
    expect(meta.getTag('property="og:url"')?.content).toBe(`${Constants.SITE_URL}/colors`);
    expect(canonical?.getAttribute('href')).toBe(`${Constants.SITE_URL}/colors`);
  });

  it('falls back to the default description and marks noindex routes', async () => {
    await TestBed.inject(Router).navigateByUrl('/hidden');
    const meta = TestBed.inject(Meta);

    expect(meta.getTag('name="description"')?.content).toBe(Constants.DEFAULT_DESCRIPTION);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('reuses one canonical link across navigations', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/colors');
    await router.navigateByUrl('/hidden');

    const links = TestBed.inject(DOCUMENT).head.querySelectorAll('link[rel="canonical"]');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe(`${Constants.SITE_URL}/hidden`);
  });
});
