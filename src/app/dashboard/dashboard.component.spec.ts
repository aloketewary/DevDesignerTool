import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { encodeScheme, generateScheme } from '../colors/utils/palette-generator';
import { GlobalSearchService } from '../search/global-search.service';
import { FavoriteSectionsService } from '../shared/services/favorite-sections.service';
import { LastVisitService } from '../shared/services/last-visit.service';
import { ProjectService } from '../shared/services/project.service';
import { RecentSectionsService } from '../shared/services/recent-sections.service';
import { UiService } from '../shared/services/ui.service';
import { DashboardComponent } from './dashboard.component';

const tab = (href: string) => ({ content: href.toUpperCase(), href, label: `MAIN.TABS.${href}` });
const tabs = ['icons', 'fonts', 'colors', 'palette', 'kit', 'json', 'about'].map(tab);
const stats = {
  generatedFrom: [],
  version: '1.1.6',
  icons: { total: 1667, libraries: 2, listed: 3, sample: ['home', 'search'] },
  fonts: { families: 884, sample: ['Roboto'] },
  colors: { palettes: 19, swatches: [{ name: 'Red', hex: '#F44336' }, { name: 'Pink', hex: '#E91E63' }] }
};

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const cardLinks = (): string[] => Array.from(host().querySelectorAll('.cards a.open'), a => a.getAttribute('href') ?? '');
  const bandLabels = (): (string | undefined)[] => Array.from(host().querySelectorAll('.band-label'), el => el.textContent?.trim());
  const cardOf = (href: string): HTMLElement =>
    host().querySelector<HTMLElement>(`article[tuiCardLarge]:has(a.open[href="${href}"])`)!;

  async function create(items = tabs) {
    localStorage.removeItem('favoriteSections');
    localStorage.removeItem('lastVisit');
    localStorage.removeItem('recentSections');
    localStorage.removeItem('project');
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideTaiga(),
        { provide: UiService, useValue: { getMainTabs: () => of(items), getAppStats: () => of(stats) } }
      ]
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', {});
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
  }
  afterEach(() => {
    localStorage.removeItem('favoriteSections');
    localStorage.removeItem('lastVisit');
    localStorage.removeItem('recentSections');
    localStorage.removeItem('project');
  });

  it('renders one card per main section except About, grouped like the sidebar', async () => {
    await create();
    expect(cardLinks()).toEqual(['/icons', '/fonts', '/colors', '/palette', '/kit', '/json']);
    expect(bandLabels()).toEqual(['NAV.GROUP.ASSETS', 'NAV.GROUP.BUILD', 'NAV.GROUP.TOOLS']);
    const bands = Array.from(host().querySelectorAll('.band'));
    expect(bands.map(band => band.querySelectorAll('.cards a.open').length)).toEqual([3, 2, 1]);
  });

  it('draws each card number large behind the card, keeps it fixed, and has no search field', async () => {
    await create();
    expect(Array.from(host().querySelectorAll('.numeral'), el => el.textContent?.trim())).toEqual(['01', '02', '03', '04', '05', '06']);
    expect(host().querySelector('.numeral')?.getAttribute('aria-hidden')).toBe('true');
    expect(host().querySelector('.shortcut')).toBeNull();
    expect(host().querySelector('input')).toBeNull();
  });

  it('makes the whole card one link with a separate pin button', async () => {
    await create();
    const card = cardOf('/icons');
    expect(card.querySelectorAll('a').length).toBe(1);
    expect(card.querySelectorAll('button.pin').length).toBe(1);
    expect(card.querySelector('a')?.getAttribute('aria-keyshortcuts')).toBe('1');
  });

  it('pins a card into a Pinned group at the top and unpins it again', async () => {
    await create();
    const pin = () => cardOf('/kit').querySelector<HTMLButtonElement>('button.pin')!;
    expect(pin().getAttribute('aria-pressed')).toBe('false');
    pin().click();
    fixture.detectChanges();
    expect(bandLabels()).toEqual(['DASHBOARD.PINNED', 'NAV.GROUP.ASSETS', 'NAV.GROUP.BUILD', 'NAV.GROUP.TOOLS']);
    const first = host().querySelector('.band:has(#pinned-title)')!;
    expect(Array.from(first.querySelectorAll('a.open'), a => a.getAttribute('href'))).toEqual(['/kit']);
    expect(host().querySelectorAll('a.open[href="/kit"]').length).toBe(1);
    expect(pin().getAttribute('aria-pressed')).toBe('true');
    expect(TestBed.inject(FavoriteSectionsService).favorites()).toEqual(['kit']);
    pin().click();
    fixture.detectChanges();
    expect(bandLabels()).not.toContain('DASHBOARD.PINNED');
  });

  it('keeps a pinned card\'s number', async () => {
    await create();
    TestBed.inject(FavoriteSectionsService).toggle('json');
    fixture.detectChanges();
    expect(cardOf('/json').querySelector('.numeral')?.textContent?.trim()).toBe('06');
  });

  it('lists recently opened sections as tiles that return to the page that was open', async () => {
    await create();
    expect(host().querySelector('.recent-list')).toBeNull();
    TestBed.inject(RecentSectionsService).recent.set(['colors', 'fonts', 'unknown']);
    TestBed.inject(LastVisitService).visits.set({ colors: '/colors/inspector?c=9575cd' });
    fixture.detectChanges();
    const tiles = Array.from(host().querySelectorAll('a.recent-tile'), a => a.getAttribute('href'));
    expect(tiles).toEqual(['/colors/inspector?c=9575cd', '/fonts']);
  });

  it('previews the last color, palette and search instead of the sample', async () => {
    await create();
    const caption = (href: string) => cardOf(href).querySelector('figcaption')?.textContent?.trim();
    expect(caption('/colors')).toBe('DASHBOARD.PREVIEW.COLORS');
    const scheme = generateScheme(() => 0.4);
    TestBed.inject(LastVisitService).visits.set({
      colors: '/colors/inspector?c=9575cd',
      palette: `/palette?p=${encodeScheme(scheme)}`,
      kit: `/kit?p=${encodeScheme(scheme)}&font=Lora`,
      icons: '/icons?q=amazon'
    });
    fixture.detectChanges();
    expect(caption('/colors')).toBe('DASHBOARD.PREVIEW.LAST_COLOR');
    expect(cardOf('/colors').querySelectorAll('.swatch').length).toBe(1);
    expect(caption('/palette')).toBe('DASHBOARD.PREVIEW.LAST_PALETTE');
    expect(cardOf('/palette').querySelectorAll('.swatch').length).toBe(scheme.families.length);
    expect(caption('/kit')).toBe('DASHBOARD.PREVIEW.LAST_PALETTE');
    expect(caption('/icons')).toBe('DASHBOARD.PREVIEW.LAST_SEARCH');
  });

  it('keeps the sample preview when the last page has nothing to show', async () => {
    await create();
    TestBed.inject(LastVisitService).visits.set({ colors: '/colors/contrast', palette: '/palette?p=not-a-palette', icons: '/icons' });
    fixture.detectChanges();
    expect(cardOf('/colors').querySelector('figcaption')?.textContent?.trim()).toBe('DASHBOARD.PREVIEW.COLORS');
    expect(cardOf('/palette').querySelector('figcaption')?.textContent?.trim()).toBe('DASHBOARD.PREVIEW.PALETTE');
    expect(cardOf('/icons').querySelector('figcaption')?.textContent?.trim()).toBe('DASHBOARD.PREVIEW.ICONS');
  });

  it('opens a card with its number key', async () => {
    await create();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', cancelable: true }));
    expect(navigate).toHaveBeenCalledWith('/fonts');
  });

  it('moves focus to the first card with an arrow key when none is focused', async () => {
    await create();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    expect(document.activeElement).toBe(host().querySelector('a.open'));
  });

  it('opens the global search from the slash key, but not while typing in a field', async () => {
    await create();
    const open = spyOn(TestBed.inject(GlobalSearchService), 'open');
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
    expect(open).not.toHaveBeenCalled();
    field.remove();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', cancelable: true }));
    expect(open).toHaveBeenCalledWith('all');
  });

  it('has no project band until a palette or font has been chosen', async () => {
    await create();
    expect(host().querySelector('.project-card')).toBeNull();
    expect(bandLabels()).not.toContain('DASHBOARD.PROJECT.LABEL');
  });

  it('shows the project palette and font with a way into each tool, and clears them', async () => {
    const palette = encodeScheme(generateScheme(() => 0.4));
    await create();
    const project = TestBed.inject(ProjectService);
    project.setPalette(palette);
    project.setFont('Lora');
    fixture.detectChanges();
    expect(host().querySelectorAll('.project-swatches li').length).toBe(8);
    expect(host().querySelector('.project-font')?.textContent).toContain('Lora');
    expect(Array.from(host().querySelectorAll('.project-actions a'), a => a.getAttribute('href')?.split('?')[0])).toEqual(['/palette', '/kit', '/handoff']);
    const handoff = host().querySelector<HTMLAnchorElement>('.project-actions a[href^="/handoff"]')!;
    expect(handoff.getAttribute('href')).toContain('font=Lora');
    host().querySelector<HTMLButtonElement>('.project-actions button')!.click();
    fixture.detectChanges();
    expect(host().querySelector('.project-card')).toBeNull();
  });

  it('shows only the kit link for a project that has a font but no palette', async () => {
    await create();
    TestBed.inject(ProjectService).setFont('Inter');
    fixture.detectChanges();
    expect(host().querySelector('.project-swatches')).toBeNull();
    expect(Array.from(host().querySelectorAll('.project-actions a'), a => a.getAttribute('href'))).toEqual(['/kit']);
  });

  it('shows an empty state when the tool list cannot be loaded', async () => {
    await create([]);
    expect(host().querySelector('app-state-message')).not.toBeNull();
    expect(host().querySelectorAll('article[tuiCardLarge]').length).toBe(0);
  });
});
