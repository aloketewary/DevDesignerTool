import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../shared/services/ui.service';
import { FontComponent } from './font.component';

const fonts = [
  { family: 'Roboto', category: 'sans-serif', files: { regular: 'https://x/roboto.ttf' } },
  { family: 'Lora', category: 'serif', files: { regular: 'https://x/lora.ttf' } }
];
const multilingual = [
  { family: 'Roboto', category: 'sans-serif', subsets: ['latin'], files: { regular: 'https://x/roboto.ttf' } },
  { family: 'Noto Sans JP', category: 'sans-serif', subsets: ['latin', 'japanese'], files: { regular: 'https://x/jp.ttf' } },
  { family: 'Noto Sans Devanagari', category: 'sans-serif', subsets: ['latin', 'devanagari'], files: { regular: 'https://x/hi.ttf' } }
];
const mixedSources = [
  ...fonts,
  { family: 'Satoshi', category: 'sans-serif', source: 'fontshare', files: { regular: 'https://x/satoshi.woff2' } }
];

describe('FontComponent', () => {
  let fixture: ComponentFixture<FontComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(getFontsData: () => unknown) {
    await TestBed.configureTestingModule({
      imports: [FontComponent],
      providers: [provideTaiga(), provideTranslateService(), provideRouter([]), { provide: UiService, useValue: { getFontsData } }]
    }).compileComponents();
    fixture = TestBed.createComponent(FontComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('lists fonts and filters by search and category', async () => {
    await create(() => of(fonts));
    expect(host().querySelectorAll('.font-row').length).toBe(2);
    fixture.componentInstance.search.set('rob');
    fixture.detectChanges();
    expect(host().querySelectorAll('.font-row').length).toBe(1);
    fixture.componentInstance.search.set('');
    fixture.componentInstance.category.set('serif');
    fixture.detectChanges();
    expect(host().querySelector('.font-name')?.textContent).toContain('Lora');
  });

  it('filters by source and shows the source on each card', async () => {
    await create(() => of(mixedSources));
    const labels = Array.from(host().querySelectorAll('.source-tabs button')).map(button => button.textContent?.trim());
    expect(labels).toEqual(['All sources', 'Google Fonts', 'Fontshare']);
    Array.from(host().querySelectorAll<HTMLButtonElement>('.source-tabs button')).find(button => button.textContent?.includes('Fontshare'))!.click();
    fixture.detectChanges();
    expect(host().querySelector('.source-tabs button[aria-pressed="true"]')?.textContent).toContain('Fontshare');
    expect(host().querySelectorAll('.font-row').length).toBe(1);
    expect(host().querySelector('.font-category')?.textContent).toContain('Fontshare');
    fixture.componentInstance.clearFilters();
    fixture.detectChanges();
    expect(host().querySelectorAll('.font-row').length).toBe(3);
  });

  it('filters by language, shows that language\'s sample and counts the families for each', async () => {
    await create(() => of(multilingual));
    expect(fixture.componentInstance.languageItems()).toEqual(['English (Latin) (3)', 'Hindi (Devanagari) (1)', 'Japanese (1)']);
    expect(host().querySelector('select#font-language')).toBeTruthy();
    fixture.componentInstance.setLanguage('Japanese (1)');
    fixture.detectChanges();
    expect(host().querySelectorAll('.font-row').length).toBe(1);
    const sample = host().querySelector('.font-sample')!;
    expect(sample.textContent).toContain('こんにちは');
    expect(sample.getAttribute('lang')).toBe('ja');
    fixture.componentInstance.previewText.set('Hello');
    fixture.detectChanges();
    expect(host().querySelector('.font-sample')?.textContent).toContain('Hello');
    fixture.componentInstance.clearFilters();
    fixture.detectChanges();
    expect(host().querySelectorAll('.font-row').length).toBe(3);
  });

  it('hides the source filter when every family comes from one source', async () => {
    await create(() => of(fonts));
    expect(host().querySelector('.source-tabs')).toBeNull();
  });

  it('has no search field of its own, and shows the active filter as a removable chip', async () => {
    await create(() => of(fonts));
    expect(host().querySelector('input[type="search"]')).toBeNull();
    expect(host().textContent).not.toContain('Search:');
    fixture.componentInstance.search.set('rob');
    fixture.detectChanges();
    const chip = Array.from(host().querySelectorAll<HTMLButtonElement>('.category-filter button')).find(b => b.textContent?.includes('Search:'))!;
    expect(chip.textContent).toContain('rob');
    chip.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.search()).toBe('');
    expect(host().querySelectorAll('.font-row').length).toBe(2);
  });

  it('links each family name to its preview route', async () => {
    await create(() => of(fonts));
    const links = Array.from(host().querySelectorAll<HTMLAnchorElement>('a.font-name'));
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/fonts/roboto', '/fonts/lora']);
  });

  it('shows an empty state when nothing matches', async () => {
    await create(() => of(fonts));
    fixture.componentInstance.search.set('zzz');
    fixture.detectChanges();
    expect(host().textContent).toContain('No fonts match your search');
  });

  it('shows an error state with a retry action when loading fails', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().querySelector('app-state-message[role=alert]')).toBeTruthy();
    expect(host().textContent).toContain('Could not load fonts');
  });
});
