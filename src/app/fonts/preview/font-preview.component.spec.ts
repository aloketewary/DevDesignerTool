import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { routes } from '../../app.routes';
import { UiService } from '../../shared/services/ui.service';
import { FontLoaderService } from '../font/font-loader.service';
import { FLYER_LAYOUTS, SAMPLE_KEY } from './flyer-layouts';
import { FontPreviewComponent } from './font-preview.component';

@Component({
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class HostComponent {}

const fonts = [
  {
    family: 'Roboto',
    category: 'sans-serif',
    variants: ['regular', 'italic', '700', '700italic'],
    subsets: ['latin', 'cyrillic'],
    files: { regular: 'https://x/roboto.ttf' }
  },
  { family: 'Open Sans', category: 'sans-serif', variants: ['regular'], subsets: ['latin'], files: { regular: 'https://x/open-sans.ttf' } },
  { family: 'Lora', category: 'serif', variants: [], subsets: [], files: {} }
];

describe('FontPreviewComponent', () => {
  let host: ComponentFixture<HostComponent>;
  let router: Router;
  let getFontsData: jasmine.Spy;
  let loadFont: jasmine.Spy;

  beforeEach(async () => {
    getFontsData = jasmine.createSpy('getFontsData').and.returnValue(of(fonts));
    loadFont = jasmine.createSpy('load').and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideTaiga(),
        provideRouter(routes),
        provideTranslateService(),
        { provide: UiService, useValue: { getFontsData } },
        { provide: FontLoaderService, useValue: { load: loadFont } }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    host = TestBed.createComponent(HostComponent);
  });

  /** Renders the host, then navigates through the real app routes. */
  async function open(url: string) {
    host.detectChanges();
    await router.navigateByUrl(url);
    await host.whenStable();
    host.detectChanges();
  }

  const el = () => host.nativeElement as HTMLElement;
  const preview = () => host.debugElement.query(By.directive(FontPreviewComponent))?.componentInstance as FontPreviewComponent | undefined;
  const documentEl = () => el().querySelector<HTMLElement>('section.document');
  const pages = () => Array.from(el().querySelectorAll<HTMLElement>('section.document > article.page'));
  const designPages = () => Array.from(el().querySelectorAll<HTMLElement>('article.page-design'));
  const specimen = () => el().querySelector<HTMLElement>('article.page-specimen');
  const button = (label: string) => Array.from(el().querySelectorAll('button')).find(item => item.textContent?.trim() === label);
  const labels = (root: HTMLElement) => Array.from(root.querySelectorAll('dt')).map(item => item.textContent?.trim());

  it('opens the preview for a font id from the route and loads that font', async () => {
    await open('/fonts/open-sans');

    expect(preview()).toBeTruthy();
    expect(el().querySelector('h1.family')?.textContent).toContain('Open Sans');
    expect(loadFont).toHaveBeenCalledWith(jasmine.objectContaining({ family: 'Open Sans' }));
    expect(documentEl()?.getAttribute('style')).toContain('"Open Sans", sans-serif');
  });

  it('keeps the font name, back link and generate action in the sticky header', async () => {
    await open('/fonts/roboto');
    const head = el().querySelector<HTMLElement>('header.preview-head');

    expect(head).toBeTruthy();
    expect(head?.querySelector('h1.family')?.textContent).toContain('Roboto');
    expect(head?.querySelector('a[href="/fonts"]')).toBeTruthy();
    expect(Array.from(head!.querySelectorAll('button')).some(item => item.textContent?.includes('FONTS_PREVIEW.GENERATE'))).toBeTrue();
  });

  it('shows a not-found state for an unknown font id instead of a document', async () => {
    await open('/fonts/no-such-font');

    expect(documentEl()).toBeNull();
    expect(el().querySelector('app-state-message')?.textContent).toContain('FONTS_PREVIEW.NOT_FOUND.HEADING');
    expect(loadFont).not.toHaveBeenCalled();
  });

  it('shows an error state with retry when the font list fails to load', async () => {
    getFontsData.and.returnValue(throwError(() => new Error('boom')));
    await open('/fonts/roboto');

    expect(el().querySelector('app-state-message[role=alert]')).toBeTruthy();
    expect(documentEl()).toBeNull();
  });

  it('generates a new color scheme on each click and applies it to the whole document', async () => {
    await open('/fonts/roboto');
    const component = preview()!;
    const before = component.scheme();
    const styleBefore = documentEl()?.getAttribute('style');

    button('FONTS_PREVIEW.GENERATE')!.click();
    host.detectChanges();

    expect(component.scheme()).not.toEqual(before);
    const styleAfter = documentEl()?.getAttribute('style') ?? '';
    expect(styleAfter).not.toEqual(styleBefore);
    expect(styleAfter).toContain(`--c-primary: ${component.swatches()[3]}`);
    expect(pages().every(page => documentEl()!.contains(page))).toBeTrue();
  });

  it('lays out a specimen page and one design page per layout in a single scroll, with no pager', async () => {
    await open('/fonts/roboto');

    expect(pages().length).toBe(FLYER_LAYOUTS.length + 1);
    expect(pages()[0]).toBe(specimen());
    expect(designPages().map(page => page.getAttribute('data-layout'))).toEqual(FLYER_LAYOUTS.map(layout => layout.id));
    expect(el().querySelector('nav.pager')).toBeNull();
    expect(button('FONTS_PREVIEW.NEXT')).toBeUndefined();
    expect(el().querySelector('button[aria-label="FONTS_PREVIEW.NEXT"]')).toBeNull();
    expect(el().querySelector('button[aria-label="FONTS_PREVIEW.PREVIOUS"]')).toBeNull();
  });

  it('gives every page a page footer', async () => {
    await open('/fonts/roboto');

    for (const page of pages()) {
      expect(page.querySelector('.page-foot')?.textContent).toContain('FONTS_PREVIEW.PAGE_OF');
    }
  });

  it('renders all six text roles and decorative shapes on every design page', async () => {
    await open('/fonts/roboto');

    expect(designPages().length).toBe(FLYER_LAYOUTS.length);
    for (const page of designPages()) {
      for (const role of Object.keys(SAMPLE_KEY)) {
        expect(page.querySelectorAll(`p.role-${role}`).length).toBe(1);
      }
      expect(page.querySelectorAll('span.shape').length).toBeGreaterThan(0);
    }
  });

  it('sets flyer text sizes from the size scale as a share of the 560px design width', async () => {
    await open('/fonts/roboto');
    const display = designPages()[0].querySelector<HTMLElement>('p.role-display');

    expect(display?.style.fontSize).toBe('10cqw');
    expect(display?.style.lineHeight).toBe('1');
  });

  it('shows the specimen details: category, weights, scripts, character set, paragraph and size scale', async () => {
    await open('/fonts/roboto');
    const page = specimen()!;

    expect(page.querySelector('.specimen-title')?.textContent).toContain('Roboto');
    expect(labels(page)).toEqual([
      'FONTS_PREVIEW.DETAILS.CATEGORY',
      'FONTS_PREVIEW.DETAILS.WEIGHTS',
      'FONTS_PREVIEW.DETAILS.SCRIPTS',
      'FONTS_PREVIEW.DETAILS.UPPERCASE',
      'FONTS_PREVIEW.DETAILS.LOWERCASE',
      'FONTS_PREVIEW.DETAILS.NUMERALS',
      'FONTS_PREVIEW.DETAILS.PUNCTUATION'
    ]);
    expect(page.querySelector('.fact dd')?.textContent).toContain('sans-serif');
    expect(page.textContent).toContain('400, 700');
    expect(page.textContent).toContain('latin, cyrillic');
    expect(page.querySelector('.paragraph')?.textContent).toContain('FONTS_PREVIEW.SAMPLE.BODY');
    expect(page.querySelectorAll('.scale-row').length).toBe(6);
    expect(page.querySelector('.scale-size')?.textContent).toContain('56 px / 3.5 rem');
    expect(page.querySelector('.scale-line')?.textContent).toContain('FONTS_PREVIEW.DETAILS.LINE_HEIGHT');
  });

  it('shows the weights and size scale on each design page', async () => {
    await open('/fonts/roboto');

    for (const page of designPages()) {
      expect(labels(page)).toEqual(['FONTS_PREVIEW.DETAILS.WEIGHTS', 'FONTS_PREVIEW.DETAILS.SCRIPTS', 'FONTS_PREVIEW.DETAILS.SIZE_SCALE']);
      expect(page.querySelectorAll('.size-chips li').length).toBe(6);
      expect(page.querySelector('.page-details')?.textContent).toContain('400, 700');
    }
  });

  it('leaves out weight and script details when the catalog has none for the family', async () => {
    await open('/fonts/lora');

    expect(labels(specimen()!)).toEqual(['FONTS_PREVIEW.DETAILS.CATEGORY', 'FONTS_PREVIEW.DETAILS.UPPERCASE', 'FONTS_PREVIEW.DETAILS.LOWERCASE', 'FONTS_PREVIEW.DETAILS.NUMERALS', 'FONTS_PREVIEW.DETAILS.PUNCTUATION']);
    for (const page of designPages()) {
      expect(labels(page)).toEqual(['FONTS_PREVIEW.DETAILS.SIZE_SCALE']);
    }
  });

  /** Replaces matchMedia for the reduced-motion query only. Other queries keep the real browser answer. */
  function mockReducedMotion(matches: boolean) {
    const real = window.matchMedia.bind(window);
    const query = {
      matches,
      addEventListener: jasmine.createSpy('addEventListener'),
      removeEventListener: jasmine.createSpy('removeEventListener')
    } as unknown as MediaQueryList;
    spyOn(window, 'matchMedia').and.callFake(text => (text.includes('reduce') ? query : real(text)));
    return query;
  }

  const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

  it('runs parallax and scroll reveal when the reader has not asked for reduced motion', async () => {
    mockReducedMotion(false);
    await open('/fonts/roboto');
    const component = preview()!;
    document.dispatchEvent(new Event('scroll'));
    await nextFrame();

    expect(component.reduceMotion()).toBeFalse();
    expect(documentEl()?.classList).toContain('reveal-ready');
    // Browsers with scroll-linked animations run parallax in CSS. The script only sets `--parallax` otherwise.
    const nativeParallax = CSS.supports('animation-timeline', 'view()');
    const parallaxSet = designPages()[0].style.getPropertyValue('--parallax') !== '';
    expect(parallaxSet).toBe(!nativeParallax);
  });

  it('turns off parallax and reveal when reduced motion is set, and keeps the content in its final place', async () => {
    mockReducedMotion(true);
    await open('/fonts/roboto');
    const component = preview()!;
    document.dispatchEvent(new Event('scroll'));
    await nextFrame();

    expect(component.reduceMotion()).toBeTrue();
    expect(documentEl()?.classList).not.toContain('reveal-ready');
    expect(pages().some(page => page.classList.contains('is-revealed'))).toBeFalse();
    expect(pages().every(page => page.style.getPropertyValue('--parallax') === '')).toBeTrue();
  });

  it('removes its scroll and reduced-motion listeners when the component is destroyed', async () => {
    const query = mockReducedMotion(false);
    const removeDocumentListener = spyOn(document, 'removeEventListener').and.callThrough();
    await open('/fonts/roboto');

    host.destroy();

    expect(removeDocumentListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), { capture: true });
    expect((query.removeEventListener as jasmine.Spy)).toHaveBeenCalledWith('change', jasmine.any(Function));
  });

  it('notes when the family has no regular file', async () => {
    await open('/fonts/lora');

    expect(el().querySelector('p.notice')?.textContent).toContain('FONTS_PREVIEW.NO_FILE');
    expect(loadFont).toHaveBeenCalled();
  });
});
