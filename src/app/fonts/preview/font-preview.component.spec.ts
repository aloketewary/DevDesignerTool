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
    files: { regular: 'https://x/roboto.ttf' },
    source: 'fontshare',
    slug: 'roboto-demo',
    license: 'ITF Free Font License'
  },
  {
    family: 'Open Sans',
    category: 'sans-serif',
    variants: ['regular', '700', '700italic'],
    subsets: ['latin', 'devanagari'],
    files: { regular: 'https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-normal.woff2' },
    source: 'google',
    slug: 'open-sans',
    license: 'OFL-1.1'
  },
  { family: 'Lora', category: 'serif', variants: [], subsets: [], files: {} }
];

describe('FontPreviewComponent', () => {
  let host: ComponentFixture<HostComponent>;
  let router: Router;
  let getFontsData: jasmine.Spy;
  let loadFont: jasmine.Spy;
  let loadWeight: jasmine.Spy;
  let loadSubset: jasmine.Spy;

  /** Taiga's auto-sizing textarea can raise Chrome's harmless "ResizeObserver loop" notice, which Karma counts as a failure. */
  beforeEach(() => {
    spyOn(window, 'ResizeObserver' as never).and.returnValue({ observe: () => undefined, unobserve: () => undefined, disconnect: () => undefined } as never);
  });

  beforeEach(async () => {
    getFontsData = jasmine.createSpy('getFontsData').and.returnValue(of(fonts));
    loadFont = jasmine.createSpy('load').and.resolveTo();
    loadWeight = jasmine.createSpy('loadWeight').and.resolveTo();
    loadSubset = jasmine.createSpy('loadSubset').and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideTaiga(),
        provideRouter(routes),
        provideTranslateService(),
        { provide: UiService, useValue: { getFontsData } },
        { provide: FontLoaderService, useValue: { load: loadFont, loadWeight, loadSubset } }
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

  it('keeps the font name, back link and download shortcut in the sticky header', async () => {
    await open('/fonts/roboto');
    const head = el().querySelector<HTMLElement>('header.preview-head');

    expect(head).toBeTruthy();
    expect(head?.querySelector('h1.family')?.textContent).toContain('Roboto');
    expect(head?.querySelector('a[href="/fonts"]')).toBeTruthy();
    expect(Array.from(head!.querySelectorAll('button')).some(item => item.textContent?.includes('FONTS_PREVIEW.DOWNLOAD'))).toBeTrue();
    expect(head?.querySelector('.category')?.textContent).toContain('Fontshare');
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
      'FONTS_PREVIEW.DETAILS.SOURCE',
      'FONTS_PREVIEW.DETAILS.LICENSE',
      'FONTS_PREVIEW.DETAILS.WEIGHTS',
      'FONTS_PREVIEW.DETAILS.SCRIPTS',
      'FONTS_PREVIEW.DETAILS.UPPERCASE',
      'FONTS_PREVIEW.DETAILS.LOWERCASE',
      'FONTS_PREVIEW.DETAILS.NUMERALS',
      'FONTS_PREVIEW.DETAILS.PUNCTUATION'
    ]);
    expect(page.querySelector('.fact dd')?.textContent).toContain('sans-serif');
    expect(page.textContent).toContain('Fontshare');
    expect(page.textContent).toContain('ITF Free Font License');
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

    expect(labels(specimen()!)).toEqual(['FONTS_PREVIEW.DETAILS.CATEGORY', 'FONTS_PREVIEW.DETAILS.SOURCE', 'FONTS_PREVIEW.DETAILS.UPPERCASE', 'FONTS_PREVIEW.DETAILS.LOWERCASE', 'FONTS_PREVIEW.DETAILS.NUMERALS', 'FONTS_PREVIEW.DETAILS.PUNCTUATION']);
    for (const page of designPages()) {
      expect(labels(page)).toEqual(['FONTS_PREVIEW.DETAILS.SIZE_SCALE']);
    }
  });

  const chip = (label: string) => Array.from(el().querySelectorAll<HTMLButtonElement>('.get-card .chips button, .get-card tui-segmented button')).find(item => item.textContent?.trim() === label);

  it('offers style and format choices and a one-click download for a Google family', async () => {
    await open('/fonts/open-sans');
    expect(Array.from(el().querySelectorAll('.get-card .chips button')).map(item => item.textContent?.trim()))
      .toEqual(jasmine.arrayContaining(['400', '700', '700 italic']));
    expect(Array.from(el().querySelectorAll('.get-card tui-segmented button')).map(item => item.textContent?.trim()).slice(0, 2))
      .toEqual(['.woff2', '.ttf']);
    expect(chip('400')?.getAttribute('aria-pressed')).toBe('true');
    expect(chip('700')?.getAttribute('aria-pressed')).toBe('false');
    expect(el().querySelector<HTMLAnchorElement>('.get-card a[href^="https://fonts.google.com/specimen/Open+Sans"]')).toBeTruthy();
  });

  it('fetches the ticked styles from jsDelivr and zips several of them', async () => {
    const fetched: string[] = [];
    spyOn(window, 'fetch').and.callFake(async (input: RequestInfo | URL) => {
      fetched.push(String(input));
      return new Response(new Uint8Array([1, 2, 3]));
    });
    const blobs: Blob[] = [];
    spyOn(URL, 'createObjectURL').and.callFake((blob: Blob | MediaSource) => {
      blobs.push(blob as Blob);
      return 'blob:test';
    });
    spyOn(HTMLAnchorElement.prototype, 'click');
    await open('/fonts/open-sans');
    chip('700')!.click();
    chip('.ttf')!.click();
    host.detectChanges();
    const download = Array.from(el().querySelectorAll<HTMLButtonElement>('.get-actions button')).find(item => item.textContent?.includes('DOWNLOAD_ZIP'))!;
    download.click();
    for (let tries = 0; tries < 50 && !blobs.length; tries++) {
      await new Promise(resolve => setTimeout(resolve));
    }
    expect(fetched.sort()).toEqual([
      'https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-normal.ttf',
      'https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-700-normal.ttf'
    ]);
    expect(blobs.length).toBe(1);
    expect(blobs[0].type).toBe('application/zip');
  });

  it('shows an error message when a font file cannot be fetched', async () => {
    spyOn(window, 'fetch').and.resolveTo(new Response('', { status: 404 }));
    await open('/fonts/open-sans');
    el().querySelector<HTMLButtonElement>('.get-actions button')!.click();
    for (let tries = 0; tries < 50 && !el().querySelector('.get-card [aria-live]')?.textContent?.includes('ERROR'); tries++) {
      await new Promise(resolve => setTimeout(resolve));
      host.detectChanges();
    }
    expect(el().querySelector('.get-card [aria-live]')?.textContent).toContain('FONTS_PREVIEW.GET.ERROR');
  });

  it('sends Fontshare families to Fontshare instead of downloading files itself', async () => {
    await open('/fonts/roboto');
    expect(el().querySelector('.get-card .chips button.chip-button[aria-pressed]')?.textContent).not.toContain('400');
    expect(el().querySelector<HTMLAnchorElement>('.get-card a[href="https://www.fontshare.com/fonts/roboto-demo"]')).toBeTruthy();
    const snippetTabs = Array.from(el().querySelectorAll('.get-card .chips button')).map(item => item.textContent?.trim());
    expect(snippetTabs.some(text => text?.includes('NPM'))).toBeFalse();
    expect(el().querySelector('.snippet')?.textContent).toContain('https://api.fontshare.com/v2/css?f[]=roboto-demo@400,700');
  });

  it('lets you type your own text and change the size in the tester', async () => {
    await open('/fonts/open-sans');
    const input = el().querySelector<HTMLTextAreaElement>('.tester-input')!;
    expect(input.style.fontFamily).toContain('Open Sans');
    input.value = 'Hello';
    input.dispatchEvent(new Event('input'));
    const range = el().querySelector<HTMLInputElement>('.tester input[type="range"]')!;
    range.value = '96';
    range.dispatchEvent(new Event('input'));
    host.detectChanges();
    expect(input.value).toBe('Hello');
    expect(input.style.fontSize).toBe('96px');
  });

  it('loads another weight when the tester weight changes, for downloadable families only', async () => {
    await open('/fonts/open-sans');
    const select = el().querySelector<HTMLSelectElement>('.tester .weight-select')!;
    select.value = '700';
    select.dispatchEvent(new Event('change'));
    host.detectChanges();
    await host.whenStable();
    expect(loadWeight).toHaveBeenCalledWith(jasmine.objectContaining({ family: 'Open Sans' }), 700, undefined);
    expect(el().querySelector<HTMLTextAreaElement>('.tester-input')!.style.fontWeight).toBe('700');
  });

  it('lets you check another language, loading its glyphs and setting the language tag', async () => {
    await open('/fonts/open-sans');
    const select = el().querySelector<HTMLSelectElement>('.tester .language-select')!;
    expect(Array.from(select.options).map(option => option.textContent?.trim()).filter(Boolean))
      .toEqual(['English (Latin)', 'Hindi (Devanagari)']);
    select.selectedIndex = Array.from(select.options).findIndex(option => option.textContent?.includes('Hindi'));
    select.dispatchEvent(new Event('change'));
    host.detectChanges();
    await host.whenStable();
    host.detectChanges();
    const input = el().querySelector<HTMLTextAreaElement>('.tester-input')!;
    expect(input.getAttribute('lang')).toBe('hi');
    expect(input.value).toContain('नमस्ते');
    expect(loadSubset).toHaveBeenCalledWith(jasmine.objectContaining({ family: 'Open Sans' }), 'devanagari');
  });

  it('has no weight choice in the tester for a Fontshare family', async () => {
    await open('/fonts/roboto');
    expect(el().querySelector('.tester .weight-select')).toBeNull();
  });

  it('makes the family the project font and opens the kit', async () => {
    localStorage.removeItem('project');
    await open('/fonts/open-sans');
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    Array.from(el().querySelectorAll<HTMLButtonElement>('header.preview-head button')).find(b => b.textContent?.includes('USE_IN_KIT'))!.click();
    expect(JSON.parse(localStorage.getItem('project')!).font).toBe('Open Sans');
    expect(navigate).toHaveBeenCalledWith('/kit');
    localStorage.removeItem('project');
  });

  it('jumps to a page from the toolbar', async () => {
    await open('/fonts/open-sans');
    const target = pages()[1];
    const scroll = spyOn(target, 'scrollIntoView');
    Array.from(el().querySelectorAll<HTMLButtonElement>('.page-jump button'))[1].click();
    expect(el().querySelectorAll('.page-jump button').length).toBe(FLYER_LAYOUTS.length + 1);
    expect(scroll).toHaveBeenCalled();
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
