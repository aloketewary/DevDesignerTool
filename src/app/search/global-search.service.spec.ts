import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ThemeService } from '../shared/services/theme.service';
import { UiService } from '../shared/services/ui.service';
import { GlobalSearchService, looksLikeColor, scopeForUrl } from './global-search.service';
import { IconSearchIndex } from './search.model';

const tabs = [
  { content: 'ICONS', href: 'icons', label: 'MAIN.TABS.ICON' },
  { content: 'FONTS', href: 'fonts', label: 'MAIN.TABS.FONT' },
  { content: 'COLORS', href: 'colors', label: 'MAIN.TABS.COLOR' }
];
const index: IconSearchIndex = {
  sets: [['material-filled', 'Google Material Icons'], ['lucide', 'Lucide'], ['fa', 'Font Awesome 4.7 Icons']],
  names: { 'arrow-back': [0, 1], 'arrow-up': [1], arrow: [0, 1, 2], home: [0] }
};
const fonts = [
  { family: 'Roboto', category: 'sans-serif' },
  { family: 'Roboto Mono', category: 'monospace' },
  { family: 'Lora', category: 'serif' }
];

const TRANSLATIONS = {
  MAIN: { TABS: { ICON: 'Icons', FONT: 'Fonts', COLOR: 'Colors' } },
  SEARCH: {
    DEST: { CONTRAST: 'Contrast checker' },
    ACTION: { DARK: 'Switch to dark theme', LIGHT: 'Switch to light theme' },
    ICON: { LIBRARIES: '{{count}} libraries' }
  }
};

describe('GlobalSearchService', () => {
  let service: GlobalSearchService;
  let router: Router;
  const toggleTheme = jasmine.createSpy('toggle');

  async function settle() {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  beforeEach(async () => {
    toggleTheme.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'fonts', children: [] }]),
        provideTranslateService(),
        { provide: ThemeService, useValue: { mode: signal('light'), toggle: toggleTheme } },
        {
          provide: UiService,
          useValue: { getMainTabs: () => of(tabs), getIconSearchIndex: () => of(index), getFontsData: () => of(fonts) }
        }
      ]
    });
    TestBed.inject(TranslateService).setTranslation('en', TRANSLATIONS);
    TestBed.inject(TranslateService).use('en');
    service = TestBed.inject(GlobalSearchService);
    router = TestBed.inject(Router);
    service.warm();
    await settle();
  });

  const ids = (scope: Parameters<GlobalSearchService['search']>[0], query: string, group: string) =>
    service.search(scope, query).find(item => item.id === group)?.results.map(result => result.title) ?? [];

  it('maps urls to a scope', () => {
    expect(scopeForUrl('/icons?q=a')).toBe('icons');
    expect(scopeForUrl('/colors/contrast')).toBe('colors');
    expect(scopeForUrl('/fonts/roboto')).toBe('fonts');
    expect(scopeForUrl('/json/format')).toBe('all');
    expect(scopeForUrl('/')).toBe('all');
  });

  it('does not treat short hex-like words as colors', () => {
    expect(looksLikeColor('bad')).toBe(false);
    expect(looksLikeColor('add')).toBe(false);
    expect(looksLikeColor('#bad')).toBe(true);
    expect(looksLikeColor('9575cd')).toBe(true);
    expect(looksLikeColor('rgb(1, 2, 3)')).toBe(true);
    expect(looksLikeColor('tomato')).toBe(true);
  });

  it('finds icons by name, best match first, with the libraries that have them', () => {
    const group = service.search('all', 'arrow').find(item => item.id === 'icons');
    expect(group?.results.map(result => result.title)).toEqual(['arrow', 'arrow-back', 'arrow-up']);
    expect(group?.results[0].detail).toBe('3 libraries');
    expect(group?.results[2].detail).toBe('Lucide');
  });

  it('links an icon result to the Icons screen with its query and first library', () => {
    const result = service.search('all', 'arrow-up').find(item => item.id === 'icons')?.results[0];
    expect(result?.url).toBe('/icons');
    expect(result?.queryParams).toEqual({ q: 'arrow up', set: 'lucide' });
  });

  it('searches fonts by family', () => {
    expect(ids('all', 'roboto', 'fonts')).toEqual(['Roboto', 'Roboto Mono']);
    expect(service.search('fonts', 'lora')[0].results[1].url).toBe('/fonts/lora');
  });

  it('keeps a scope to its own kind of result', () => {
    expect(service.search('icons', 'roboto').length).toBe(0);
    expect(service.search('fonts', 'arrow').length).toBe(0);
    expect(service.search('icons', 'home').map(group => group.id)).toEqual(['icons']);
  });

  it('offers a see-all row when more icons match than are listed', () => {
    const many: IconSearchIndex = {
      sets: [['lucide', 'Lucide']],
      names: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`star-${i}`, [0]]))
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: ThemeService, useValue: { mode: signal('light'), toggle: toggleTheme } },
        { provide: UiService, useValue: { getMainTabs: () => of(tabs), getIconSearchIndex: () => of(many), getFontsData: () => of([]) } }
      ]
    });
    TestBed.inject(TranslateService).setTranslation('en', TRANSLATIONS);
    TestBed.inject(TranslateService).use('en');
    const other = TestBed.inject(GlobalSearchService);
    other.warm();
    return settle().then(() => {
      const results = other.search('all', 'star').find(item => item.id === 'icons')?.results ?? [];
      expect(results.length).toBe(6);
      expect(results[5].id).toBe('icons:more');
      expect(results[5].queryParams).toEqual({ q: 'star' });
    });
  });

  it('puts a show-all filter row first inside a single-screen scope, keeping the chosen collection', () => {
    const rows = service.search('icons', 'arrow').find(item => item.id === 'icons')?.results ?? [];
    expect(rows[0].id).toBe('icons:more');
    expect(rows[0].queryParams).toEqual({ q: 'arrow' });
    expect(rows[0].merge).toBeTrue();
    expect(rows.length).toBe(4);
    const fontRows = service.search('fonts', 'roboto')[0].results;
    expect(fontRows[0].id).toBe('fonts:more');
    expect(fontRows.length).toBe(3);
  });

  it('merges existing query params when a show-all row is activated', () => {
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    service.activate(service.search('icons', 'arrow')[0].results[0]);
    expect(navigate).toHaveBeenCalledWith(['/icons'], { queryParams: { q: 'arrow' }, queryParamsHandling: 'merge' });
  });

  it('turns a color into inspect and contrast links', () => {
    const results = service.search('all', '#9575cd').find(item => item.id === 'colors')?.results ?? [];
    expect(results.map(result => result.url)).toEqual(['/colors/inspector', '/colors/contrast']);
    expect(results[0].queryParams).toEqual({ c: '9575cd' });
    expect(results[1].queryParams).toEqual({ fg: '9575cd' });
    expect(results[0].swatch).toBe('#9575CD');
  });

  it('accepts short bare hex only inside the Colors scope', () => {
    expect(service.search('all', 'bad').find(item => item.id === 'colors')).toBeUndefined();
    expect(service.search('colors', 'bad').find(item => item.id === 'colors')?.results.length).toBe(2);
  });

  it('finds tools and sub pages', () => {
    expect(ids('all', 'contrast', 'tools')).toEqual(['Contrast checker']);
    expect(ids('all', 'icons', 'tools')).toEqual(['Icons']);
  });

  it('lists where to go when the query is empty, and nothing for a single-kind scope', () => {
    expect(service.search('all', '').map(group => group.id)).toEqual(['tools', 'actions']);
    expect(service.search('colors', '').map(group => group.id)).toEqual(['tools']);
    expect(service.search('icons', '')).toEqual([]);
  });

  it('opens scoped to the current screen and resets the query', async () => {
    await router.navigateByUrl('/fonts');
    service.query.set('old');
    service.open();
    expect(service.isOpen()).toBeTrue();
    expect(service.scope()).toBe('fonts');
    expect(service.query()).toBe('');
    service.open('all');
    expect(service.scope()).toBe('all');
  });

  it('toggles the theme from the action result', () => {
    const action = service.search('all', 'dark').find(item => item.id === 'actions')?.results[0];
    expect(action?.action).toBe('toggle-theme');
    service.open();
    service.activate(action!);
    expect(toggleTheme).toHaveBeenCalled();
    expect(service.isOpen()).toBeFalse();
  });

  it('navigates with query params when a result is activated', () => {
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    const result = service.search('all', 'arrow-up').find(item => item.id === 'icons')!.results[0];
    service.activate(result);
    expect(navigate).toHaveBeenCalledWith(['/icons'], { queryParams: { q: 'arrow up', set: 'lucide' }, queryParamsHandling: undefined });
  });
});
