import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import locale from '../../assets/i18n/locale-en.json';
import { ThemeService } from '../shared/services/theme.service';
import { ToolInputService } from '../shared/services/tool-input.service';
import { ToolShortcutsService } from '../shared/services/tool-shortcuts.service';
import { UiService } from '../shared/services/ui.service';
import { isToolBase, toolIds } from '../shared/utils/tool-nav';
import { GlobalSearchService, looksLikeColor, scopeForUrl, SUB_DESTINATIONS } from './global-search.service';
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
  MAIN: { TABS: { ICON: 'Icons', FONT: 'Fonts', COLOR: 'Colors', TEXT: 'Text', JSON: 'JSON' } },
  TEXT: { TOOL: { jwt: 'JWT', format: 'Format & minify' } },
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
    localStorage.clear();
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

  describe('pinned and recent tools', () => {
    let shortcuts: ToolShortcutsService;

    beforeEach(() => {
      shortcuts = TestBed.inject(ToolShortcutsService);
      shortcuts.toggle('/text/jwt');
      shortcuts.recent.set(['/text/jwt', '/json/format']);
    });

    afterEach(() => localStorage.clear());

    it('lists them first when the query is empty', () => {
      const groups = service.search('all', '');
      expect(groups.map(group => group.id)).toEqual(['pinned', 'recent', 'tools', 'actions']);
      expect(groups[0].results.map(result => [result.title, result.detail, result.url])).toEqual([['JWT', 'Text', '/text/jwt']]);
      expect(groups[1].results.map(result => [result.title, result.detail, result.url])).toEqual([['Format & minify', 'JSON', '/json/format']]);
      expect(groups[0].label).toBe('SEARCH.GROUP.PINNED');
      expect(groups[1].label).toBe('SEARCH.GROUP.RECENT');
    });

    it('gives each row its own id and the group it belongs to', () => {
      const rows = service.search('all', '').filter(group => group.id === 'pinned' || group.id === 'recent').flatMap(group => group.results);
      expect(rows.map(row => [row.id, row.group])).toEqual([['pinned:/text/jwt', 'pinned'], ['recent:/json/format', 'recent']]);
    });

    it('does not list them in a narrower scope or while searching', () => {
      expect(service.search('colors', '').map(group => group.id)).toEqual(['tools']);
      expect(service.search('all', 'icons').map(group => group.id)).not.toContain('pinned');
    });

    it('leaves the groups out when nothing is pinned or recent', () => {
      shortcuts.toggle('/text/jwt');
      shortcuts.recent.set([]);
      expect(service.search('all', '').map(group => group.id)).toEqual(['tools', 'actions']);
    });
  });

  describe('pasted text', () => {
    const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const translate = () => TestBed.inject(TranslateService);

    beforeEach(() => {
      translate().setTranslation('en', {
        ...TRANSLATIONS,
        DETECT: { OPEN_IN: 'Open in {{tool}}', KIND: { jwt: 'a JWT', json: 'JSON', color: 'a color' } },
        TEXT: { TOOL: { jwt: 'JWT', format: 'Format & minify' } },
      });
    });

    it('puts the tool that fits first, with what it looks like as the detail', async () => {
      await service.setPasted(JWT);
      const groups = service.search('all', JWT);
      expect(groups[0].id).toBe('detected');
      expect(groups[0].label).toBe('DETECT.GROUP');
      expect(groups[0].results.map(result => [result.title, result.detail, result.url])).toEqual([['Open in JWT', 'a JWT', '/text/jwt']]);
      expect(groups[0].results[0].handoff).toEqual({ text: JWT, direction: undefined });
    });

    it('matches the field even though it drops line breaks', async () => {
      const json = '{\n  "a": 1\n}';
      await service.setPasted(json);
      expect(service.search('all', '{  "a": 1}')[0].id).toBe('detected');
      expect(service.search('all', json.replace(/\n/g, ''))[0].results[0].handoff?.text).toBe(json);
    });

    it('offers nothing once the field no longer holds the pasted text', async () => {
      await service.setPasted(JWT);
      expect(service.search('all', `${JWT}x`).map(group => group.id)).not.toContain('detected');
      expect(service.search('all', 'jwt').map(group => group.id)).not.toContain('detected');
      expect(service.search('all', '').map(group => group.id)).not.toContain('detected');
    });

    it('offers nothing in a narrower scope, or when nothing fits', async () => {
      await service.setPasted(JWT);
      expect(service.search('colors', JWT).map(group => group.id)).not.toContain('detected');
      await service.setPasted('just some words');
      expect(service.search('all', 'just some words').map(group => group.id)).not.toContain('detected');
    });

    it('leaves colors to the Colors group', async () => {
      await service.setPasted('#ff8800');
      const groups = service.search('all', '#ff8800');
      expect(groups.map(group => group.id)).not.toContain('detected');
      expect(groups.map(group => group.id)).toContain('colors');
    });

    it('hands the text to the tool when the result is chosen', async () => {
      const navigate = spyOn(router, 'navigate').and.resolveTo(true);
      await service.setPasted(JWT);
      service.activate(service.search('all', JWT)[0].results[0]);
      expect(navigate).toHaveBeenCalledWith(['/text/jwt'], { queryParams: undefined, queryParamsHandling: undefined });
      expect(TestBed.inject(ToolInputService).take('/text/jwt')?.text).toBe(JWT);
    });

    it('forgets the paste when the overlay opens again', async () => {
      await service.setPasted(JWT);
      service.open('all');
      expect(service.pasted()).toBe('');
    });
  });

  describe('tool destinations', () => {
    const resolve = (key: string): unknown => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locale);

    it('has a destination for every tool page', () => {
      const urls = SUB_DESTINATIONS.map(item => item.url);
      const missing = (['text', 'json', 'ai', 'frontend', 'devops'] as const)
        .flatMap(base => toolIds(base).map(id => `/${base}/${id}`))
        .filter(path => !urls.includes(path));
      expect(missing).toEqual([]);
    });

    it('points only at tool pages that exist, and each id is used once', () => {
      const toolUrls = SUB_DESTINATIONS.filter(item => isToolBase(item.section)).map(item => item.url);
      const known = (['text', 'json', 'ai', 'frontend', 'devops'] as const).flatMap(base => toolIds(base).map(id => `/${base}/${id}`));
      expect(toolUrls.filter(url => !known.includes(url))).toEqual([]);
      expect(new Set(SUB_DESTINATIONS.map(item => item.id)).size).toBe(SUB_DESTINATIONS.length);
    });

    it('has a translation for every label, so no raw key is ever shown', () => {
      expect(SUB_DESTINATIONS.filter(item => typeof resolve(item.labelKey) !== 'string').map(item => item.labelKey)).toEqual([]);
    });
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
