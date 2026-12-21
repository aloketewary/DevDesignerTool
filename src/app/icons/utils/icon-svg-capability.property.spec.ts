import * as fc from 'fast-check';
import { CatalogEntry, CollectionCapabilities, CollectionDefinition, CollectionSourceAdapter, RendererKind } from '../models/catalog';
import { COLLECTION_ADAPTERS, validateInlineSvg } from './icon-adapters';
import { toCatalogEntries } from './icon-matching';

/**
 * Feature: icons-browser-redesign
 * Property 6: SVG download follows entry and collection capability
 * Validates: Requirements 4.5, 4.6
 *
 * An SVG download format exists if and only if the entry carries a valid SVG source and the collection's
 * capabilities allow SVG export. Every non-download (clipboard) format has a non-empty value.
 */
describe('Property 6: SVG download follows entry and collection capability', () => {
  const runs = { numRuns: 150 };

  const pick = (alphabet: string) => fc.constantFrom(...alphabet.split(''));
  const word = (alphabet: string, minLength = 1, maxLength = 16) =>
    fc.array(pick(alphabet), { minLength, maxLength }).map(chars => chars.join(''));

  const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const ligatureArb = word(ALNUM + '_');
  const fontClassArb = word('abcdefghijklmnopqrstuvwxyz0123456789-').map(rest => `fa-${rest}`);
  const svgIdentifierArb = word(ALNUM + '._-');
  const nameArb = word(ALNUM + ' -_', 1, 24).filter(value => value.trim().length > 0);
  const sourceIdArb = word(ALNUM + '-_', 1, 12);

  const viewBoxFor = (collectionId: string): string => {
    if (collectionId === 'phosphor') return '0 0 256 256';
    if (collectionId === 'bootstrap') return '0 0 16 16';
    if (collectionId.startsWith('fa6-')) return '0 0 512 512';
    return '0 0 24 24';
  };

  const pathArb = word('MmLlHhVvCcZz0123456789 .-', 1, 30).map(d => `<path d="${d}"/>`);
  const validSvgArb = (collectionId: string): fc.Arbitrary<string> =>
    fc.tuple(fc.array(pathArb, { minLength: 1, maxLength: 4 }), fc.constantFrom('', '<!-- @license example -->'))
      .map(([paths, comment]) => `${comment}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBoxFor(collectionId)}">${paths.join('')}</svg>`);

  /** Inputs the inline-SVG adapters must reject, so such entries never reach the catalog or gain a download. */
  const invalidSvgArb = (collectionId: string): fc.Arbitrary<unknown> => fc.oneof(
    fc.constant(undefined),
    fc.constant(null),
    fc.constant(42),
    fc.constant(''),
    fc.constant('<path d="M0 0"/>'),
    fc.constant(`<svg viewBox="${viewBoxFor(collectionId)}"><script>alert(1)</script></svg>`),
    fc.constant(`<svg viewBox="${viewBoxFor(collectionId)}" onload="alert(1)"><path d="M0 0"/></svg>`),
    fc.constant('<svg viewBox="1 2 3 4"><path d="M0 0"/></svg>'),
    fc.constant(`<svg viewBox="${viewBoxFor(collectionId)}"><path d="M0 0"/>`)
  );

  interface Generated {
    adapter: CollectionSourceAdapter;
    icons: Record<string, unknown>[];
    entries: CatalogEntry[];
    capabilities: CollectionCapabilities | undefined;
  }

  const capabilitiesArb: fc.Arbitrary<CollectionCapabilities | undefined> =
    fc.oneof(fc.constant(undefined), fc.boolean().map(svgExportAllowed => ({ svgExportAllowed })));

  const iconArb = (adapter: CollectionSourceAdapter): fc.Arbitrary<Record<string, unknown>> => {
    const identifier = adapter.rendererKind === 'ligature' ? ligatureArb : adapter.rendererKind === 'font-class' ? fontClassArb : svgIdentifierArb;
    const base = fc.record({ id: sourceIdArb, name: nameArb, ligature: identifier });
    if (adapter.rendererKind !== 'inline-svg') {
      // Non-SVG sources may carry stray SVG markup; it must never turn into a download.
      return fc.tuple(base, fc.option(validSvgArb('lucide'), { nil: undefined })).map(([icon, svg]) => (svg === undefined ? icon : { ...icon, svg }));
    }
    return fc.tuple(base, fc.oneof({ weight: 3, arbitrary: validSvgArb(adapter.id) }, { weight: 1, arbitrary: invalidSvgArb(adapter.id) }))
      .map(([icon, svg]) => ({ ...icon, svg }));
  };

  const generatedFor = (adapters: readonly CollectionSourceAdapter[]): fc.Arbitrary<Generated> =>
    fc.constantFrom(...adapters).chain(adapter =>
      fc.tuple(
        fc.uniqueArray(iconArb(adapter), { minLength: 1, maxLength: 8, selector: icon => icon['id'] as string }),
        capabilitiesArb
      ).map(([icons, capabilities]): Generated => {
        const collection: CollectionDefinition = { id: adapter.id, name: `Name of ${adapter.id}`, author: 'Author', format: adapter.format, data: `./${adapter.id}.json` };
        const source = { categories: [{ key: 'all', name: 'All', icons }] };
        // A source with no valid icon is rejected as a whole, which yields no entries.
        return { adapter, icons, entries: loadEntries(collection, adapter, source, capabilities), capabilities };
      }));

  function loadEntries(collection: CollectionDefinition, adapter: CollectionSourceAdapter, source: unknown, capabilities: CollectionCapabilities | undefined): CatalogEntry[] {
    try {
      return toCatalogEntries(collection, adapter, source, capabilities).flatMap(category => category.entries);
    } catch {
      return [];
    }
  }

  const exportAllowed = (capabilities: CollectionCapabilities | undefined): boolean => capabilities?.svgExportAllowed === true;

  const assertSvgGating = ({ icons, entries, capabilities }: Generated): void => {
    const allowed = exportAllowed(capabilities);
    for (const entry of entries) {
      const downloads = entry.copyFormats.filter(format => format.action === 'download');
      const svgFormats = entry.copyFormats.filter(format => format.id === 'svg');
      const hasValidSvgSource = typeof entry.sourceSvg === 'string' && validateInlineSvg(entry.sourceSvg, /^0 0 \d+ \d+$/) === null;

      // Iff: download exists exactly when the entry has valid SVG source and the collection permits export.
      expect(svgFormats.length > 0).toBe(hasValidSvgSource && allowed);
      expect(downloads.length).toBe(svgFormats.length);
      expect(svgFormats.length).toBeLessThanOrEqual(1);

      for (const download of downloads) {
        expect(download.id).toBe('svg');
        expect(download.value).toBe(entry.sourceSvg as string);
        expect(download.mimeType).toBe('image/svg+xml');
        expect(download.fileName).toBe(`${entry.ligature}.svg`);
      }

      // Non-download (clipboard) formats are never empty.
      for (const format of entry.copyFormats.filter(candidate => candidate.action !== 'download')) {
        expect(format.action).toBe('copy');
        expect(format.value.trim().length).toBeGreaterThan(0);
      }
    }

    // Entries without valid SVG source must not exist as downloadable: stray or invalid SVG input never yields a download.
    const downloadableEntries = entries.filter(entry => entry.copyFormats.some(format => format.id === 'svg'));
    const sourceSvgById = new Map(icons.map(icon => [icon['id'] as string, icon['svg']]));
    for (const entry of downloadableEntries) {
      expect(allowed).toBe(true);
      expect(entry.renderer.kind).toBe('inline-svg');
      expect(sourceSvgById.get(entry.id.slice(entry.collectionId.length + 1))).toBe(entry.sourceSvg);
    }
  };

  it('covers every renderer kind with at least one registered adapter', () => {
    const kinds = new Set<RendererKind>(COLLECTION_ADAPTERS.map(adapter => adapter.rendererKind));
    expect([...kinds].sort()).toEqual(['font-class', 'inline-svg', 'ligature']);
  });

  it('SVG download exists iff the entry has valid SVG source and the collection allows export (all collections)', () => {
    fc.assert(fc.property(generatedFor(COLLECTION_ADAPTERS), assertSvgGating), runs);
  });

  for (const kind of ['inline-svg', 'font-class', 'ligature'] as const) {
    it(`holds for every ${kind} collection`, () => {
      const adapters = COLLECTION_ADAPTERS.filter(adapter => adapter.rendererKind === kind);
      fc.assert(fc.property(generatedFor(adapters), generated => {
        assertSvgGating(generated);
        if (kind !== 'inline-svg') {
          // Entries without an inline SVG source never offer a download, whatever the capability.
          for (const entry of generated.entries) expect(entry.copyFormats.some(format => format.action === 'download')).toBe(false);
        }
      }), runs);
    });
  }

  it('offers a download for every valid inline-SVG entry when export is allowed, and none when it is denied or omitted', () => {
    const inlineSvg = COLLECTION_ADAPTERS.filter(adapter => adapter.rendererKind === 'inline-svg');
    fc.assert(fc.property(generatedFor(inlineSvg), ({ entries, capabilities }) => {
      for (const entry of entries) {
        expect(entry.copyFormats.some(format => format.id === 'svg')).toBe(exportAllowed(capabilities));
      }
    }), runs);
  });

  it('rejects entries whose SVG source is invalid, so they never gain a download', () => {
    const inlineSvg = COLLECTION_ADAPTERS.filter(adapter => adapter.rendererKind === 'inline-svg');
    fc.assert(fc.property(generatedFor(inlineSvg), ({ adapter, icons, entries }) => {
      const validIds = new Set(
        icons.filter(icon => typeof icon['svg'] === 'string' && validateInlineSvg(icon['svg'], new RegExp(`^${viewBoxFor(adapter.id)}$`)) === null).map(icon => icon['id'])
      );
      expect(entries.map(entry => entry.id.slice(entry.collectionId.length + 1)).sort()).toEqual([...validIds].sort() as string[]);
    }), runs);
  });
});
