import * as fc from 'fast-check';
import { CatalogEntry, CollectionDefinition } from '../models/catalog';
import { COLLECTION_ADAPTERS, escapeHtml } from './icon-adapters';
import { toCatalogEntries } from './icon-matching';

/**
 * Feature: icons-browser-redesign
 * Property 5: Raw-name and HTML format preserve source usage identifiers
 * Validates: Requirements 4.4, 8.3
 */
describe('Property 5: Raw-name and HTML format preserve source usage identifiers', () => {
  const runs = { numRuns: 150 };

  const unescapeHtml = (value: string): string =>
    value.replace(/&(amp|lt|gt|quot|#39);/g, (_, code: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[code] as string));

  const pick = (alphabet: string) => fc.constantFrom(...alphabet.split(''));
  const word = (alphabet: string, minLength = 1, maxLength = 16) =>
    fc.array(pick(alphabet), { minLength, maxLength }).map(chars => chars.join(''));

  const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const ligatureArb = word(ALNUM + '_');
  const fontClassArb = word('abcdefghijklmnopqrstuvwxyz0123456789-').map(rest => `fa-${rest}`);
  const svgIdentifierArb = word(ALNUM + '._-');
  // Display names are free text in the source and may carry HTML special characters; they must not leak into formats.
  const nameArb = word(ALNUM + ' <>&"\'-_', 1, 24).filter(value => value.trim().length > 0);
  const sourceIdArb = word(ALNUM + '-_', 1, 12);

  const viewBoxFor = (collectionId: string): fc.Arbitrary<string> => {
    if (collectionId === 'phosphor') return fc.constant('0 0 256 256');
    if (collectionId === 'bootstrap') return fc.constant('0 0 16 16');
    if (collectionId.startsWith('fa6-')) return fc.tuple(fc.integer({ min: 1, max: 640 }), fc.integer({ min: 1, max: 640 })).map(([w, h]) => `0 0 ${w} ${h}`);
    return fc.constant('0 0 24 24');
  };

  const pathArb = word('MmLlHhVvCcZz0123456789 .-', 1, 30).map(d => `<path d="${d}"/>`);
  const svgArb = (collectionId: string): fc.Arbitrary<string> =>
    fc.tuple(
      viewBoxFor(collectionId),
      fc.array(pathArb, { minLength: 1, maxLength: 4 }),
      fc.constantFrom('', '<!-- @license example - ISC -->', '<!--! Font Awesome Free -->'),
      fc.constantFrom('', ' ', '\n'),
      fc.boolean()
    ).map(([viewBox, paths, comment, space, wrapInGroup]) => {
      const body = wrapInGroup ? `<g>${paths.join(space)}</g>` : paths.join(space);
      return `${comment}${space}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${space}${body}${space}</svg>`;
    });

  const iconFields = (adapterId: string, rendererKind: string): fc.Arbitrary<Record<string, unknown>> => {
    const identifier = rendererKind === 'ligature' ? ligatureArb : rendererKind === 'font-class' ? fontClassArb : svgIdentifierArb;
    return fc.record({
      id: sourceIdArb,
      name: nameArb,
      ligature: identifier,
      ...(rendererKind === 'inline-svg' ? { svg: svgArb(adapterId) } : {})
    });
  };

  interface Generated {
    collection: CollectionDefinition;
    icons: Record<string, unknown>[];
    entries: CatalogEntry[];
    svgExportAllowed: boolean;
  }

  const generatedArb: fc.Arbitrary<Generated> = fc.constantFrom(...COLLECTION_ADAPTERS).chain(adapter =>
    fc.tuple(
      fc.uniqueArray(iconFields(adapter.id, adapter.rendererKind), { minLength: 1, maxLength: 8, selector: icon => icon['id'] as string }),
      fc.boolean()
    ).map(([icons, svgExportAllowed]) => {
      const collection: CollectionDefinition = { id: adapter.id, name: `Name of ${adapter.id}`, author: 'Author', format: adapter.format, data: `./${adapter.id}.json` };
      const source = { categories: [{ key: 'all', name: 'All', icons }] };
      const entries = toCatalogEntries(collection, adapter, source, { svgExportAllowed }).flatMap(category => category.entries);
      return { collection, icons, entries, svgExportAllowed };
    }));

  const formatValue = (entry: CatalogEntry, id: 'html' | 'name' | 'svg') => entry.copyFormats.find(format => format.id === id)?.value;

  it('keeps every generated icon as an entry (generator stays inside the adapter-accepted space)', () => {
    fc.assert(fc.property(generatedArb, ({ icons, entries }) => {
      expect(entries.length).toBe(icons.length);
    }), runs);
  });

  it('raw-name format equals the source identifier exactly', () => {
    fc.assert(fc.property(generatedArb, ({ icons, entries }) => {
      entries.forEach((entry, index) => {
        const source = icons[index]['ligature'] as string;
        expect(formatValue(entry, 'name')).toBe(source);
        expect(entry.ligature).toBe(source);
      });
    }), runs);
  });

  it('class and ligature HTML formats round-trip the identifier through extract and unescape', () => {
    const htmlPatterns: Record<string, RegExp> = {
      'font-class': /^<i class="fa ([^"]*)" aria-hidden="true"><\/i>$/,
      ligature: /^<i class="material-icons">([^<]*)<\/i>$/
    };
    fc.assert(fc.property(generatedArb, ({ icons, entries }) => {
      entries.forEach((entry, index) => {
        if (entry.renderer.kind === 'inline-svg') return;
        const html = formatValue(entry, 'html') as string;
        const match = htmlPatterns[entry.renderer.kind].exec(html);
        expect(match).withContext(html).not.toBeNull();
        expect(unescapeHtml(match![1])).toBe(icons[index]['ligature'] as string);
      });
    }), runs);
  });

  it('inline-SVG HTML format contains the validated source SVG payload unchanged', () => {
    fc.assert(fc.property(generatedArb, ({ icons, entries, svgExportAllowed }) => {
      entries.forEach((entry, index) => {
        if (entry.renderer.kind !== 'inline-svg') return;
        const sourceSvg = icons[index]['svg'] as string;
        expect(formatValue(entry, 'html')).toContain(sourceSvg);
        expect(entry.renderer.value).toBe(sourceSvg);
        expect(entry.sourceSvg).toBe(sourceSvg);
        // Download format, when offered, also carries the unmodified payload.
        expect(formatValue(entry, 'svg')).toBe(svgExportAllowed ? sourceSvg : undefined);
      });
    }), runs);
  });

  it('escapeHtml output unescapes back to any input, including HTML special characters', () => {
    const specialText = fc.array(fc.oneof(pick('&<>"\''), pick('abc;#39 &amp;lt;')), { maxLength: 30 }).map(chars => chars.join(''));
    fc.assert(fc.property(specialText, value => {
      const escaped = escapeHtml(value);
      expect(escaped).not.toMatch(/[<>"']/);
      expect(unescapeHtml(escaped)).toBe(value);
    }), runs);
  });
});
