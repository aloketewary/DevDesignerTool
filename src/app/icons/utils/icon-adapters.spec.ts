import iconsList from '../../../assets/config/icons_list.json';
import iconSources from '../../../assets/config/icon_sources.json';
import { CollectionDefinition } from '../models/catalog';
import { COLLECTION_ADAPTERS, getCollectionAdapter, validateInlineSvg } from './icon-adapters';
import { toCatalogEntries } from './icon-matching';

const definition = (id: string, format: string): CollectionDefinition => ({ id, name: `Name of ${id}`, author: 'Author', format, data: `./${id}.json` });
const svgIcon = (id: string, svg: string, ligature = id) => ({ id, name: ligature.replace(/-/g, ' '), ligature, svg });
const envelope = (...icons: unknown[]) => ({ categories: [{ key: 'all', name: 'All', icons }] });
const lucideSvg = '<!-- @license lucide-static - ISC --> <svg class="lucide" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"> <path d="m1 1 2 2" /> </svg>';
const fa6Svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512"><!--! Font Awesome Free --><path d="M0 0z"/></svg>';

describe('icon-adapters', () => {
  it('registers an adapter matching the format hint of every icons_list.json collection', () => {
    for (const item of iconsList) {
      const adapter = getCollectionAdapter(definition(item.for, item.format));
      expect(adapter?.id).withContext(item.for).toBe(item.for);
      expect(adapter?.rendererKind).withContext(item.for).toBe(item.format === 'fa' ? 'font-class' : 'inline-svg');
    }
  });

  it('fails closed for unknown collection IDs and mismatched format hints', () => {
    expect(getCollectionAdapter(definition('unknown-set', 'svg'))).toBeUndefined();
    expect(getCollectionAdapter(definition('fa', 'svg'))).toBeUndefined();
    expect(getCollectionAdapter(definition('lucide', 'fa'))).toBeUndefined();
  });

  it('normalizes inline SVG icons without rewriting the source markup', () => {
    const collection = definition('lucide', 'svg');
    const [category] = toCatalogEntries(collection, getCollectionAdapter(collection)!, envelope(svgIcon('lucide-home', lucideSvg, 'home')), { svgExportAllowed: true });
    const [entry] = category.entries;

    expect(category).toEqual(jasmine.objectContaining({ key: 'all', name: 'All' }));
    expect(entry.id).toBe('lucide:lucide-home');
    expect(entry.collectionId).toBe('lucide');
    expect(entry.renderer).toEqual({ kind: 'inline-svg', value: lucideSvg });
    expect(entry.sourceSvg).toBe(lucideSvg);
    expect(entry.copyFormats.map(format => format.id)).toEqual(['html', 'name', 'svg']);
    expect(entry.copyFormats[2]).toEqual(jasmine.objectContaining({ action: 'download', value: lucideSvg, fileName: 'home.svg' }));
  });

  it('omits SVG download unless the verified collection allows export', () => {
    const collection = definition('fa6-solid', 'svg');
    const adapter = getCollectionAdapter(collection)!;
    const formats = toCatalogEntries(collection, adapter, envelope(svgIcon('a', fa6Svg)))[0].entries[0].copyFormats;
    expect(formats.map(format => format.id)).toEqual(['html', 'name']);
  });

  it('normalizes Font Awesome 4 class entries and ignores their group_id', () => {
    const collection = definition('fa', 'fa');
    const source = { categories: [{ key: '4.7.0', name: '4.7.0', icons: [{ id: 'fa-500px', name: 'fa-500px', ligature: 'fa-500px', group_id: 'fa-500px' }] }] };
    const [entry] = toCatalogEntries(collection, getCollectionAdapter(collection)!, source, { svgExportAllowed: true })[0].entries;

    expect(entry.category).toBe('4.7.0');
    expect(entry.renderer).toEqual({ kind: 'font-class', value: 'fa-500px' });
    expect(entry.copyFormats.map(format => format.id)).toEqual(['html', 'name']);
    expect(entry.copyFormats[0].value).toBe('<i class="fa fa-500px" aria-hidden="true"></i>');
  });

  it('normalizes legacy Material ligature entries', () => {
    const collection = definition('material', 'ligature');
    const source = { categories: [{ key: 'action', name: 'action', icons: [{ id: 'ic_home', name: 'home', ligature: 'home', codepoint: 'E88A' }] }] };
    const [entry] = toCatalogEntries(collection, getCollectionAdapter(collection)!, source)[0].entries;
    expect(entry.renderer).toEqual({ kind: 'ligature', value: 'home' });
    expect(entry.copyFormats[0].value).toBe('<i class="material-icons">home</i>');
  });

  it('rejects malformed envelopes and unsupported formats', () => {
    const collection = definition('lucide', 'svg');
    const adapter = getCollectionAdapter(collection)!;
    for (const bad of [null, 'x', [], {}, { categories: 'x' }]) {
      expect(adapter.parse(collection, bad)).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'malformed-source' }) });
    }
    expect(adapter.parse(collection, { categories: [{ key: 'a', name: 'a' }] })).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'malformed-category' }) });
    expect(adapter.parse(definition('lucide', 'fa'), envelope())).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'unsupported-format' }) });
    expect(() => toCatalogEntries(collection, adapter, {})).toThrowError(/lucide/);
  });

  it('skips invalid and duplicate icons and fails when none remain', () => {
    const collection = definition('phosphor', 'svg');
    const adapter = getCollectionAdapter(collection)!;
    const good = svgIcon('ok', '<svg viewBox="0 0 256 256"><path d="M0 0z"/></svg>');
    const result = adapter.parse(collection, envelope(
      good,
      good,
      svgIcon('script', '<svg viewBox="0 0 256 256"><script>alert(1)</script></svg>'),
      svgIcon('wrong-viewbox', '<svg viewBox="0 0 24 24"><path d="M0 0z"/></svg>'),
      { id: 'no-svg', name: 'x', ligature: 'x' },
      { id: '', name: 'x', ligature: 'x', svg: good.svg },
      42
    ));
    if (!('categories' in result)) throw new Error('expected a successful parse');
    expect(result.categories[0].entries.map(entry => entry.id)).toEqual(['phosphor:ok']);
    expect(result.skipped).toBe(6);
    expect(adapter.parse(collection, envelope({ id: 'x' }))).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'no-valid-entries' }) });
  });

  it('validates SVG roots, tags and attributes', () => {
    const viewBox = /^0 0 24 24$/;
    expect(validateInlineSvg(lucideSvg, viewBox)).toBeNull();
    expect(validateInlineSvg('<svg viewBox="0 0 24 24"><path onclick="x()"/></svg>', viewBox)).not.toBeNull();
    expect(validateInlineSvg('<svg viewBox="0 0 24 24"><use href="#a"/></svg>', viewBox)).not.toBeNull();
    expect(validateInlineSvg('<svg viewBox="0 0 24 24"><svg viewBox="0 0 24 24"></svg></svg>', viewBox)).not.toBeNull();
    expect(validateInlineSvg('<div><svg viewBox="0 0 24 24"></svg></div>', viewBox)).not.toBeNull();
    expect(validateInlineSvg('<svg viewBox="0 0 24 24"><path/>', viewBox)).not.toBeNull();
  });

  it('has one adapter per ID', () => {
    const ids = COLLECTION_ADAPTERS.map(adapter => adapter.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// ---------------------------------------------------------------------------
// Task 2.13: per-collection fixtures. Each fixture is a trimmed copy of real entries from the bundled
// source file (same field names, markup conventions and category keys), not a synthetic schema.
// Requirements: 6.1, 6.6, 8.1, 8.2, 8.4.
// ---------------------------------------------------------------------------

const FA6_NOTICE =
  '<!--! Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc. -->';
const material = (path: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">${path}</svg>`;
const fa6 = (viewBox: string, path: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="currentColor">${FA6_NOTICE}<path d="${path}"/></svg>`;

interface RealIcon { id: string; name: string; ligature: string; svg?: string; group_id?: string; codepoint?: string; keywords?: string[] }
interface CollectionFixture {
  id: string;
  format: 'svg' | 'fa';
  libraryName: string;
  /** Root viewBox each fixture icon carries in the real file. */
  viewBoxes: string[];
  categories: { key: string; name: string; icons: RealIcon[] }[];
}

const realIcon = (id: string, name: string, ligature: string, svg: string, groupId: string) =>
  ({ id, name, ligature, group_id: groupId, codepoint: '', keywords: [name], svg });

const materialFixture = (style: string, libraryName: string, a: string, b: string): CollectionFixture => ({
  id: `material-${style}`,
  format: 'svg',
  libraryName,
  viewBoxes: ['0 0 24 24', '0 0 24 24'],
  categories: [
    { key: 'more-icons', name: 'More icons', icons: [realIcon(`material-${style}-maximize`, 'maximize', 'maximize', material(a), 'more-icons')] },
    { key: 'action', name: 'Action', icons: [realIcon(`material-${style}-trending_flat`, 'trending flat', 'trending_flat', material(b), 'action')] }
  ]
});

const FIXTURES: CollectionFixture[] = [
  materialFixture('filled', 'Material Icons', '<path d="M3 3h18v2H3z"/>', '<path d="m22 12-4-4v3H3v2h15v3z"/>'),
  materialFixture('outlined', 'Material Icons', '<path d="M3 3h18v2H3V3z"/>', '<path d="m22 12-4-4v3H3v2h15v3l4-4z"/>'),
  materialFixture('round', 'Material Icons', '<circle cx="12" cy="18" r="2"/>', '<path d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z"/>'),
  materialFixture('sharp', 'Material Icons', '<path d="M2 4h20v16H2z"/>', '<path d="M19 3H5v18l7-3 7 3V3z"/>'),
  {
    id: 'mdi',
    format: 'svg',
    libraryName: 'Material Design Icons',
    viewBoxes: ['0 0 24 24', '0 0 24 24'],
    categories: [
      {
        key: 'developer-languages',
        name: 'Developer / Languages',
        icons: [realIcon('mdi-code-brackets', 'code brackets', 'code-brackets', '<svg xmlns="http://www.w3.org/2000/svg" id="mdi-code-brackets" viewBox="0 0 24 24" fill="currentColor"><path d="M15,4V6H18V18H15V20H20V4M4,4V20H9V18H6V6H9V4H4Z" /></svg>', 'developer-languages')]
      },
      {
        key: 'math',
        name: 'Math',
        icons: [realIcon('mdi-minus', 'minus', 'minus', '<svg xmlns="http://www.w3.org/2000/svg" id="mdi-minus" viewBox="0 0 24 24" fill="currentColor"><path d="M19,13H5V11H19V13Z" /></svg>', 'math')]
      }
    ]
  },
  {
    id: 'fa6-solid',
    format: 'svg',
    libraryName: 'Font Awesome 6',
    viewBoxes: ['0 0 320 512', '0 0 448 512'],
    categories: [
      { key: 'more-icons', name: 'More Icons', icons: [realIcon('fa6-solid-7', '7', '7', fa6('0 0 320 512', 'M0 64C0 46.3 14.3 32 32 32l256 0z'), 'more-icons')] },
      { key: 'alphabet', name: 'Alphabet', icons: [realIcon('fa6-solid-o', 'o', 'o', fa6('0 0 448 512', 'M224 96a160 160 0 1 0 0 320 160 160 0 1 0 0-320z'), 'alphabet')] }
    ]
  },
  {
    id: 'fa6-regular',
    format: 'svg',
    libraryName: 'Font Awesome 6',
    viewBoxes: ['0 0 384 512', '0 0 512 512'],
    categories: [
      { key: 'business', name: 'Business', icons: [realIcon('fa6-regular-file', 'file', 'file', fa6('0 0 384 512', 'M320 464c8.8 0 16-7.2 16-16l0-288-80 0z'), 'business')] },
      { key: 'accessibility', name: 'Accessibility', icons: [realIcon('fa6-regular-circle-question', 'circle question', 'circle-question', fa6('0 0 512 512', 'M464 256A208 208 0 1 0 48 256a208 208 0 1 0 416 0z'), 'accessibility')] }
    ]
  },
  {
    id: 'fa6-brands',
    format: 'svg',
    libraryName: 'Font Awesome 6',
    viewBoxes: ['0 0 448 512', '0 0 448 512'],
    categories: [
      { key: 'more-icons', name: 'More Icons', icons: [realIcon('fa6-brands-houzz', 'houzz', 'houzz', fa6('0 0 448 512', 'M275.9 330.7H171.3V480H17V32h109.5v104.5z'), 'more-icons')] },
      { key: 'accessibility', name: 'Accessibility', icons: [realIcon('fa6-brands-accessible-icon', 'accessible icon', 'accessible-icon', fa6('0 0 448 512', 'M423.9 255.8L411 413.1c-3.3 40.7z'), 'accessibility')] }
    ]
  },
  {
    id: 'lucide',
    format: 'svg',
    libraryName: 'Lucide',
    viewBoxes: ['0 0 24 24'],
    categories: [
      {
        key: 'all-icons',
        name: 'All icons',
        icons: [realIcon('lucide-minus', 'minus', 'minus', '<!-- @license lucide-static v1.94.0 - ISC --> <svg class="lucide lucide-minus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 12h14" /> </svg>', 'all-icons')]
      }
    ]
  },
  {
    id: 'tabler',
    format: 'svg',
    libraryName: 'Tabler Icons',
    viewBoxes: ['0 0 24 24', '0 0 24 24'],
    categories: [
      {
        key: 'text',
        name: 'Text',
        icons: [realIcon('tabler-alphabet-ethiopic', 'alphabet ethiopic', 'alphabet-ethiopic', '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-alphabet-ethiopic" > <path stroke="none" d="M0 0h24v24H0z" fill="none" /> <path d="M6 19h2v-10a4 4 0 1 1 8 0v10h2" /> </svg>', 'text')]
      },
      {
        key: 'development',
        name: 'Development',
        icons: [realIcon('tabler-prompt', 'prompt', 'prompt', '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-prompt" > <path stroke="none" d="M0 0h24v24H0z" fill="none" /> <path d="M5 7l5 5l-5 5" /> <path d="M13 17l6 0" /> </svg>', 'development')]
      }
    ]
  },
  {
    id: 'heroicons',
    format: 'svg',
    libraryName: 'Heroicons',
    viewBoxes: ['0 0 24 24'],
    categories: [
      {
        key: 'all-icons',
        name: 'All icons',
        icons: [realIcon('heroicons-minus-small', 'minus small', 'minus-small', '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" aria-hidden="true" data-slot="icon"> <path stroke-linecap="round" stroke-linejoin="round" d="M18 12H6"/> </svg>', 'all-icons')]
      }
    ]
  },
  {
    id: 'phosphor',
    format: 'svg',
    libraryName: 'Phosphor Icons',
    viewBoxes: ['0 0 256 256'],
    categories: [
      {
        key: 'all-icons',
        name: 'All icons',
        icons: [realIcon('phosphor-cell-signal-none', 'cell signal none', 'cell-signal-none', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor"><path d="M48,192v8a8,8,0,0,1-16,0v-8a8,8,0,0,1,16,0Z"/></svg>', 'all-icons')]
      }
    ]
  },
  {
    id: 'bootstrap',
    format: 'svg',
    libraryName: 'Bootstrap Icons',
    viewBoxes: ['0 0 16 16'],
    categories: [
      {
        key: 'all-icons',
        name: 'All icons',
        icons: [realIcon('bootstrap-circle-fill', 'circle fill', 'circle-fill', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-circle-fill" viewBox="0 0 16 16"> <circle cx="8" cy="8" r="8"/> </svg>', 'all-icons')]
      }
    ]
  },
  {
    id: 'fa',
    format: 'fa',
    libraryName: 'Font Awesome 4.7',
    viewBoxes: [],
    categories: [
      {
        key: '4.7.0',
        name: '4.7.0',
        icons: [
          { id: 'fa-500px', name: 'fa-500px', ligature: 'fa-500px', group_id: 'fa-500px', codepoint: 'fa-500px', keywords: ['500px'] },
          { id: 'fa-address-book-o', name: 'fa-address-book-o', ligature: 'fa-address-book-o', group_id: 'fa-address-book-o', codepoint: 'fa-address-book-o', keywords: ['address book o'] }
        ] as RealIcon[]
      }
    ]
  }
];

const sourceEnvelope = (fixture: CollectionFixture) => ({ categories: fixture.categories });
const fixtureDefinition = (fixture: CollectionFixture) => definition(fixture.id, fixture.format);
const configuredIds = iconsList.map(item => item.for);
const SOURCES = iconSources as { collectionId: string; dataPath: string; rendererKind: string }[];

describe('icon-adapters: 14 configured collection fixtures', () => {
  it('has exactly one fixture for each ID configured in icons_list.json', () => {
    expect(FIXTURES.map(fixture => fixture.id).sort()).toEqual([...configuredIds].sort());
    expect(configuredIds.length).toBe(14);
  });

  describe('configured paths (Requirements 6.1, 6.6, 8.1)', () => {
    for (const item of iconsList) {
      it(`${item.for}: icons_list.json data path matches the icon_sources.json dataPath and renderer`, () => {
        const record = SOURCES.filter(source => source.collectionId === item.for);
        expect(record.length).toBe(1);
        // `icons_list.json` serves paths relative to the app (`./assets/...`); the registry uses repo paths (`src/assets/...`).
        expect(item.data.replace(/^\.\//, 'src/')).toBe(record[0].dataPath);
        expect(item.data).toMatch(/^\.\/assets\/config\/(icons\/[a-z0-9-]+|font_awesome_icon_data)\.json$/);
        expect(record[0].rendererKind).toBe(item.format === 'fa' ? 'font-class' : 'inline-svg');
      });
    }

    it('lists no icon_sources.json record that icons_list.json does not configure', () => {
      expect(SOURCES.map(source => source.collectionId).sort()).toEqual([...configuredIds].sort());
    });
  });

  for (const fixture of FIXTURES) {
    describe(fixture.id, () => {
      const collection = fixtureDefinition(fixture);
      const adapter = getCollectionAdapter(collection)!;
      const capabilities = { svgExportAllowed: true };
      const parseOk = (source: unknown) => {
        const result = adapter.parse(collection, source, capabilities);
        if (!('categories' in result)) throw new Error(`expected success, got ${JSON.stringify(result)}`);
        return result;
      };

      it('has a registered adapter for its configured format hint', () => {
        expect(adapter).toBeDefined();
        expect(adapter.id).toBe(fixture.id);
        expect(adapter.rendererKind).toBe(fixture.format === 'fa' ? 'font-class' : 'inline-svg');
      });

      it('maps categories and preserves identity without rewriting source data', () => {
        const source = sourceEnvelope(fixture);
        const before = JSON.stringify(source);
        const result = parseOk(source);

        expect(JSON.stringify(source)).toBe(before);
        expect(result.skipped).toBe(0);
        expect(result.diagnostics).toEqual([]);
        expect(result.categories.map(category => [category.key, category.name])).toEqual(fixture.categories.map(category => [category.key, category.name]));

        result.categories.forEach((category, categoryIndex) => {
          const sourceIcons = fixture.categories[categoryIndex].icons;
          expect(category.entries.length).toBe(sourceIcons.length);
          category.entries.forEach((entry, iconIndex) => {
            const icon = sourceIcons[iconIndex];
            expect(entry.id).toBe(`${fixture.id}:${icon.id}`);
            expect(entry.collectionId).toBe(fixture.id);
            expect(entry.collectionName).toBe(collection.name);
            expect(entry.libraryName).toBe(fixture.libraryName);
            expect(entry.category).toBe(category.key);
            expect(entry.name).toBe(icon.name);
            expect(entry.ligature).toBe(icon.ligature);
          });
        });
      });

      if (fixture.format === 'svg') {
        it('builds the exact inline-SVG renderer payload and viewBox', () => {
          const entries = parseOk(sourceEnvelope(fixture)).categories.flatMap(category => category.entries);
          const sourceIcons = fixture.categories.flatMap(category => category.icons);
          entries.forEach((entry, index) => {
            const svg = sourceIcons[index].svg!;
            expect(entry.renderer).toEqual({ kind: 'inline-svg', value: svg });
            expect(entry.sourceSvg).toBe(svg);
            expect(/viewBox="([^"]*)"/.exec(entry.sourceSvg!)?.[1]).toBe(fixture.viewBoxes[index]);
          });
        });

        it('derives html, name and gated svg Copy Formats from the same payload', () => {
          const [entry] = parseOk(sourceEnvelope(fixture)).categories[0].entries;
          expect(entry.copyFormats.map(format => format.id)).toEqual(['html', 'name', 'svg']);
          expect(entry.copyFormats[0]).toEqual(jasmine.objectContaining({ action: 'copy', value: entry.sourceSvg }));
          expect(entry.copyFormats[1]).toEqual(jasmine.objectContaining({ action: 'copy', value: entry.ligature }));
          expect(entry.copyFormats[2]).toEqual(jasmine.objectContaining({
            action: 'download', value: entry.sourceSvg, mimeType: 'image/svg+xml', fileName: `${entry.ligature}.svg`
          }));

          const withoutExport = adapter.parse(collection, sourceEnvelope(fixture), { svgExportAllowed: false });
          if (!('categories' in withoutExport)) throw new Error('expected success');
          expect(withoutExport.categories[0].entries[0].copyFormats.map(format => format.id)).toEqual(['html', 'name']);
          const defaults = adapter.parse(collection, sourceEnvelope(fixture));
          if (!('categories' in defaults)) throw new Error('expected success');
          expect(defaults.categories[0].entries[0].copyFormats.map(format => format.id)).toEqual(['html', 'name']);
        });

        it('skips invalid records with diagnostics and keeps the valid entries', () => {
          const good = fixture.categories[0].icons[0];
          const goodSvg = good.svg!;
          const invalid: unknown[] = [
            realIcon('bad-viewbox', 'bad', 'bad-viewbox', goodSvg.replace(/viewBox="[^"]*"/, 'viewBox="0 0 24"'), 'x'),
            { id: 'no-svg', name: 'no svg', ligature: 'no-svg' },
            realIcon('has-script', 'script', 'has-script', goodSvg.replace('</svg>', '<script>alert(1)</script></svg>'), 'x'),
            realIcon('empty-name', '  ', 'empty-name', goodSvg, 'x'),
            realIcon('bad-ligature', 'bad', 'has space', goodSvg, 'x'),
            'not-an-object',
            good
          ];
          const source = { categories: [{ ...fixture.categories[0], icons: [good, ...invalid] }, ...fixture.categories.slice(1)] };
          const result = parseOk(source);

          expect(result.categories[0].entries.map(entry => entry.id)).toEqual([`${fixture.id}:${good.id}`]);
          expect(result.skipped).toBe(invalid.length);
          expect(result.diagnostics.length).toBe(invalid.length);
          for (const message of result.diagnostics) expect(message.startsWith(`${fixture.id}: `)).toBeTrue();
          // Other categories remain unaffected.
          expect(result.categories.length).toBe(fixture.categories.length);
        });

        it('drops a category whose icons are all invalid and fails when nothing is valid', () => {
          const [first, ...rest] = fixture.categories;
          const emptied = { ...first, icons: [{ id: 'x', name: 'x', ligature: 'x' }] };
          const withEmpty = rest.length > 0 ? parseOk({ categories: [emptied, ...rest] }) : undefined;
          if (withEmpty) expect(withEmpty.categories.map(category => category.key)).toEqual(rest.map(category => category.key));
          expect(adapter.parse(collection, { categories: [emptied] }, capabilities)).toEqual({
            ok: false,
            error: jasmine.objectContaining({ code: 'no-valid-entries' })
          });
        });

        it('rejects an icon whose viewBox belongs to a different collection family', () => {
          const foreign = ['0 0 16 16', '0 0 256 256', '0 0 24 24'].filter(viewBox => !fixture.viewBoxes.includes(viewBox))[0];
          const svg = fixture.categories[0].icons[0].svg!.replace(/viewBox="[^"]*"/, `viewBox="${foreign}"`);
          const source = { categories: [{ ...fixture.categories[0], icons: [{ ...fixture.categories[0].icons[0], svg }] }] };
          const result = adapter.parse(collection, source, capabilities);
          // FA6 accepts any `0 0 W H` box by design (variable width); every other family pins its box.
          if (fixture.id.startsWith('fa6-')) expect(result.ok).toBeTrue();
          else expect(result).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'no-valid-entries' }) });
        });
      } else {
        it('builds the Font Awesome 4 class renderer payload and html/name formats only', () => {
          const entries = parseOk(sourceEnvelope(fixture)).categories[0].entries;
          expect(entries.map(entry => entry.renderer)).toEqual([
            { kind: 'font-class', value: 'fa-500px' },
            { kind: 'font-class', value: 'fa-address-book-o' }
          ]);
          for (const entry of entries) {
            expect(entry.sourceSvg).toBeUndefined();
            expect(entry.copyFormats.map(format => format.id)).toEqual(['html', 'name']);
            expect(entry.copyFormats[0].value).toBe(`<i class="fa ${entry.ligature}" aria-hidden="true"></i>`);
            expect(entry.copyFormats[1].value).toBe(entry.ligature);
          }
        });

        it('ignores source group_id/codepoint and skips invalid class names with diagnostics', () => {
          const good = fixture.categories[0].icons[0];
          const invalid: unknown[] = [
            { id: 'fa-no-prefix', name: 'x', ligature: '500px', group_id: 'fa-no-prefix', codepoint: 'fa-no-prefix' },
            { id: 'fa-Upper', name: 'x', ligature: 'fa-Upper' },
            { id: 'fa-quote', name: 'x', ligature: 'fa-"><script>' },
            { id: 'fa-missing', name: 'x' },
            { id: 'fa-empty-name', name: '', ligature: 'fa-empty-name' },
            42,
            good
          ];
          const result = parseOk({ categories: [{ ...fixture.categories[0], icons: [good, ...invalid] }] });
          expect(result.categories[0].entries.map(entry => entry.id)).toEqual(['fa:fa-500px']);
          expect(result.skipped).toBe(invalid.length);
          expect(result.diagnostics.length).toBe(invalid.length);
          for (const message of result.diagnostics) expect(message.startsWith('fa: ')).toBeTrue();
        });

        it('rejects inline SVG sources, which are a different schema', () => {
          const svgIcon = realIcon('fa-svg', 'svg', 'fa-svg', '<svg viewBox="0 0 24 24"><path d="M0 0z"/></svg>', 'x');
          const result = adapter.parse(collection, { categories: [{ key: 'a', name: 'a', icons: [{ id: 'fa-svg', name: 'x', ligature: 'svg-only', svg: svgIcon.svg }] }] });
          expect(result).toEqual({ ok: false, error: jasmine.objectContaining({ code: 'no-valid-entries' }) });
        });
      }

      it('fails closed for unsupported schema and unsupported format hints', () => {
        const malformed: unknown[] = [undefined, null, 'text', 7, [], {}, { categories: {} }, { icons: [] }];
        for (const source of malformed) {
          expect(adapter.parse(collection, source, capabilities))
            .withContext(JSON.stringify(source))
            .toEqual({ ok: false, error: jasmine.objectContaining({ code: 'malformed-source' }) });
        }
        const badCategories: unknown[] = [
          { categories: [null] },
          { categories: [{ key: 'a', name: 'a' }] },
          { categories: [{ key: '', name: 'a', icons: [] }] },
          { categories: [{ key: 'a', name: 'a', icons: 'x' }] }
        ];
        for (const source of badCategories) {
          expect(adapter.parse(collection, source, capabilities))
            .withContext(JSON.stringify(source))
            .toEqual({ ok: false, error: jasmine.objectContaining({ code: 'malformed-category' }) });
        }
        for (const format of ['png', 'ligature', fixture.format === 'svg' ? 'fa' : 'svg']) {
          expect(adapter.parse(definition(fixture.id, format), sourceEnvelope(fixture), capabilities))
            .withContext(format)
            .toEqual({ ok: false, error: jasmine.objectContaining({ code: 'unsupported-format' }) });
          expect(getCollectionAdapter(definition(fixture.id, format))).withContext(format).toBeUndefined();
        }
        expect(() => toCatalogEntries(collection, adapter, { categories: 'x' })).toThrowError(new RegExp(fixture.id));
      });
    });
  }
});
