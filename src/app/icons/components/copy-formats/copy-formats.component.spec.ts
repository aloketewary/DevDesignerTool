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
});
