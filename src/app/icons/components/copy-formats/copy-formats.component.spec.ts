import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { CatalogEntry, CopyFormat } from '../../models/catalog';
import { CopyFormatsComponent } from './copy-formats.component';

const html: CopyFormat = { id: 'html', action: 'copy', label: 'ICONS.COPY.HTML', value: '<i class="material-icons">home</i>' };
const name: CopyFormat = { id: 'name', action: 'copy', label: 'ICONS.COPY.NAME', value: 'home' };
const svg: CopyFormat = {
  id: 'svg', action: 'download', label: 'ICONS.COPY.SVG', value: '<svg viewBox="0 0 24 24"></svg>',
  mimeType: 'image/svg+xml', fileName: 'home.svg'
};

function entryWith(copyFormats: CopyFormat[], id = 'material:home'): CatalogEntry {
  return {
    id, collectionId: 'material', collectionName: 'Material', libraryName: 'Material', category: 'all',
    name: 'home', ligature: 'home', renderer: { kind: 'ligature', value: 'home' }, copyFormats
  };
}

describe('CopyFormatsComponent', () => {
  let fixture: ComponentFixture<CopyFormatsComponent>;
  let writeText: jasmine.Spy;
  const host = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(host().querySelectorAll<HTMLElement>('.format-row'));
  const live = () => host().querySelector('[aria-live="polite"]')!.textContent!.trim();

  async function render(entry: CatalogEntry) {
    fixture = TestBed.createComponent(CopyFormatsComponent);
    fixture.componentRef.setInput('entry', entry);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    writeText = jasmine.createSpy('writeText').and.resolveTo();
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    TestBed.configureTestingModule({
      imports: [CopyFormatsComponent],
      providers: [provideTaiga(), provideTranslateService({ fallbackLang: 'en' })]
    });
    TestBed.inject(TranslateService).setTranslation('en', {
      APP: { COPY: { SUCCESSFULL_MSG: 'copied to clipboard' } },
      ICONS: { COPY: {
        HEADING: 'Copy and export', HTML: 'HTML', NAME: 'Icon name', SVG: 'SVG file',
        REACT: 'React component', ANDROID: 'Android vector drawable', FLUTTER: 'Flutter widget',
        SIZE: 'Size', COLOR: 'Color', COLOR_AUTO: 'Inherited', COLOR_RESET: 'Use the inherited color',
        PROJECT: 'Project', PROJECT_HINT: 'Keep this icon', PROJECT_FULL: 'Project is full', ADD_TO_PROJECT: 'Add', IN_PROJECT: 'In project',
        COPIED: '{{label}} copied to clipboard', FAILED: 'Could not copy {{label}}.',
        COPY_ACTION: 'Copy {{label}}', DOWNLOAD_ACTION: 'Download {{label}}', MANUAL_LABEL: '{{label}} text'
      } }
    });
    TestBed.inject(TranslateService).use('en');
  });

  it('renders one row per supported format, in entry order', async () => {
    await render(entryWith([html, name]));
    expect(rows().map(row => row.dataset['format'])).toEqual(['html', 'name']);
    expect(host().querySelector('button[aria-label="Copy HTML"]')).toBeTruthy();
    expect(host().querySelector('button[aria-label="Copy Icon name"]')).toBeTruthy();
  });

  it('renders no download control when the entry has no svg format', async () => {
    await render(entryWith([html, name]));
    expect(host().querySelector('button[aria-label^="Download"]')).toBeNull();
  });

  it('copies the exact format value and shows a visible, announced confirmation', async () => {
    await render(entryWith([html, name]));
    host().querySelector<HTMLButtonElement>('button[aria-label="Copy Icon name"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledOnceWith('home');
    expect(host().querySelector('[data-format="name"] .format-status')?.textContent).toContain('copied to clipboard');
    expect(live()).toBe('Icon name copied to clipboard');
  });

  it('shows an error and the text in a read-only field when the clipboard write fails', async () => {
    writeText.and.rejectWith(new DOMException('denied', 'NotAllowedError'));
    await render(entryWith([html, name]));
    host().querySelector<HTMLButtonElement>('button[aria-label="Copy HTML"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const field = host().querySelector<HTMLTextAreaElement>('textarea.format-manual')!;
    expect(field.readOnly).toBeTrue();
    expect(field.value).toBe(html.value);
    expect(host().querySelector('.format-error')?.textContent).toContain('Could not copy HTML.');
    expect(host().querySelector('.format-status')).toBeNull();
    expect(live()).toBe('Could not copy HTML.');
  });

  it('downloads svg with the format mime type and file name', async () => {
    const createUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    let savedAs = '';
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) { savedAs = this.download; });
    await render(entryWith([html, name, svg]));
    host().querySelector<HTMLButtonElement>('button[aria-label="Download SVG file"]')!.click();

    expect(createUrl).toHaveBeenCalledTimes(1);
    expect((createUrl.calls.mostRecent().args[0] as Blob).type).toBe('image/svg+xml');
    expect(savedAs).toBe('home.svg');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('omits a download format that lacks a mime type or file name', async () => {
    await render(entryWith([name, { ...svg, mimeType: undefined }]));
    expect(rows().map(row => row.dataset['format'])).toEqual(['name']);
  });

  it('clears copy results when another entry is selected', async () => {
    await render(entryWith([name]));
    host().querySelector<HTMLButtonElement>('button[aria-label="Copy Icon name"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(live()).not.toBe('');

    fixture.componentRef.setInput('entry', entryWith([name], 'material:search'));
    fixture.detectChanges();
    expect(live()).toBe('');
    expect(host().querySelector('.format-status')).toBeNull();
  });
  describe('code snippets', () => {
    const sourceSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M0 0h24v24H0z"/></svg>';
    const svgEntry = (): CatalogEntry => ({
      ...entryWith([html, name]), renderer: { kind: 'inline-svg', value: sourceSvg }, sourceSvg
    });
    it('adds React, Android and Flutter rows for an inline-svg entry', async () => {
      await render(svgEntry());
      expect(rows().map(row => row.dataset['format'])).toEqual(['html', 'name', 'react', 'android', 'flutter']);
    });
    it('adds no snippets or options for a font entry', async () => {
      await render(entryWith([html, name]));
      expect(rows().map(row => row.dataset['format'])).toEqual(['html', 'name']);
      expect(host().querySelector('.snippet-options')).toBeNull();
    });
    it('copies a snippet at the chosen size', async () => {
      await render(svgEntry());
      host().querySelectorAll<HTMLButtonElement>('tui-segmented button')[2].click();
      fixture.detectChanges();
      host().querySelector<HTMLButtonElement>('button[aria-label="Copy Android vector drawable"]')!.click();
      await fixture.whenStable();
      expect(writeText.calls.mostRecent().args[0]).toContain('android:width="32dp"');
    });
    it('applies a chosen color and can reset it', async () => {
      await render(svgEntry());
      const input = host().querySelector<HTMLInputElement>('#snippet-color')!;
      input.value = '#ff0000';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      host().querySelector<HTMLButtonElement>('button[aria-label="Copy Android vector drawable"]')!.click();
      await fixture.whenStable();
      expect(writeText.calls.mostRecent().args[0]).toContain('android:fillColor="#FF0000"');
      host().querySelector<HTMLButtonElement>('button[aria-label="Use the inherited color"]')!.click();
      fixture.detectChanges();
      expect(host().querySelector('button[aria-label="Use the inherited color"]')).toBeNull();
    });
  });
  describe('project', () => {
    const sourceSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M0 0h24v24H0z"/></svg>';
    const svgEntry = (): CatalogEntry => ({
      ...entryWith([html, name, svg], 'lucide:star'), renderer: { kind: 'inline-svg', value: sourceSvg }, sourceSvg
    });
    beforeEach(() => localStorage.removeItem('project'));
    afterEach(() => localStorage.removeItem('project'));

    it('adds the icon to the project and removes it on a second press', async () => {
      await render(svgEntry());
      const button = () => host().querySelector<HTMLButtonElement>('.project-row button')!;
      button().click();
      fixture.detectChanges();
      const saved = JSON.parse(localStorage.getItem('project')!);
      expect(saved.icons[0]).toEqual(jasmine.objectContaining({ id: 'lucide:star', name: 'home', exportable: true }));
      expect(button().getAttribute('aria-pressed')).toBe('true');
      button().click();
      fixture.detectChanges();
      expect(localStorage.getItem('project')).toBeNull();
      expect(button().getAttribute('aria-pressed')).toBe('false');
    });

    it('offers no project button for an entry without SVG source', async () => {
      await render(entryWith([html, name]));
      expect(host().querySelector('.project-row')).toBeNull();
    });
  });
});
