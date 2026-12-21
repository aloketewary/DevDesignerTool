import * as fc from 'fast-check';
import iconsList from '../../../assets/config/icons_list.json';
import { CollectionDefinition, CopyFormat, NormalizedCategory, RendererKind } from '../models/catalog';
import { getCollectionAdapter } from './icon-adapters';
import { toCatalogEntries } from './icon-matching';

const configuredCollections = iconsList.map(item => ({ id: item.for, format: item.format }));
// The legacy aggregate Material font is still registered while the service bridges it.
const legacyCollections = [{ id: 'material', format: 'ligature' }];
const allCollections = [...configuredCollections, ...legacyCollections];

const viewBoxFor = (id: string): fc.Arbitrary<string> => {
  if (id.startsWith('fa6-')) {
    return fc.tuple(fc.integer({ min: 1, max: 1000 }), fc.integer({ min: 1, max: 1000 })).map(([w, h]) => `0 0 ${w} ${h}`);
  }
  if (id === 'phosphor') return fc.constant('0 0 256 256');
  if (id === 'bootstrap') return fc.constant('0 0 16 16');
  return fc.constant('0 0 24 24');
};

const pathData = fc
  .array(fc.constantFrom(...'MLHVZmlhvz0123456789 .,-'.split('')), { minLength: 1, maxLength: 20 })
  .map(chars => chars.join(''));
const shapeArbitrary = fc.oneof(
  pathData.map(d => `<path d="${d}"/>`),
  fc.tuple(fc.nat(24), fc.nat(24), fc.integer({ min: 1, max: 12 })).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`),
  fc.tuple(fc.nat(24), fc.nat(24)).map(([w, h]) => `<rect width="${w}" height="${h}" fill="none"/>`)
);
const licenseComment = fc.constantFrom('', '<!-- @license ISC -->', '<!--! Font Awesome Free -->');

/** Valid inline SVG for the collection: single allowlisted `<svg>` root with the collection's viewBox. */
const svgFor = (id: string): fc.Arbitrary<string> =>
  fc.tuple(viewBoxFor(id), fc.array(shapeArbitrary, { minLength: 1, maxLength: 4 }), licenseComment, licenseComment)
    .map(([viewBox, shapes, before, inside]) =>
      `${before}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inside}${shapes.join('')}</svg>`);

const identifier = (alphabet: string, regexHead = ''): fc.Arbitrary<string> =>
  fc.array(fc.constantFrom(...alphabet.split('')), { minLength: 1, maxLength: 12 }).map(chars => regexHead + chars.join(''));

const ligatureFor = (format: string): fc.Arbitrary<string> => {
  switch (format) {
    case 'fa': return identifier('abcdefghijklmnopqrstuvwxyz0123456789-', 'fa-');
    case 'ligature': return identifier('abcXYZ019_');
    default: return identifier('abcXYZ019._-');
  }
};

const nonBlank = fc.string({ minLength: 1, maxLength: 16 }).filter(value => value.trim().length > 0);

interface SourceIcon { id: string; name: string; ligature: string; svg?: string; group_id?: string; codepoint?: string }
interface SourceCategory { key: string; name: string; icons: SourceIcon[] }

const iconFor = (collection: { id: string; format: string }): fc.Arbitrary<Omit<SourceIcon, 'id'>> =>
  collection.format === 'svg'
    ? fc.record({ name: nonBlank, ligature: ligatureFor('svg'), svg: svgFor(collection.id) })
    : fc.record({ name: nonBlank, ligature: ligatureFor(collection.format) }, { requiredKeys: ['name', 'ligature'] });

/** Valid source envelope with globally unique icon ids and unique category keys. */
const sourceFor = (collection: { id: string; format: string }): fc.Arbitrary<SourceCategory[]> =>
  fc.array(
    fc.record({ name: nonBlank, icons: fc.array(iconFor(collection), { minLength: 1, maxLength: 5 }) }),
    { minLength: 1, maxLength: 4 }
  ).map(categories => {
    let counter = 0;
    return categories.map((category, categoryIndex) => ({
      key: `cat-${categoryIndex}`,
      name: category.name,
      icons: category.icons.map(icon => ({ ...icon, id: `src-${counter++}` }))
    }));
  });

const caseArbitrary = fc.constantFrom(...allCollections).chain(collection =>
  fc.record({
    collection: fc.constant(collection),
    collectionName: nonBlank,
    categories: sourceFor(collection),
    svgExportAllowed: fc.boolean()
  }));

const expectedCopyFormats = (
  kind: RendererKind, payload: string, ligature: string, svg: string | undefined, svgExportAllowed: boolean
): CopyFormat[] => {
  const html = kind === 'inline-svg' ? payload
    : kind === 'font-class' ? `<i class="fa ${payload}" aria-hidden="true"></i>`
    : `<i class="material-icons">${payload}</i>`;
  const formats: CopyFormat[] = [
    { id: 'html', action: 'copy', label: 'ICONS.COPY.HTML', value: html },
    { id: 'name', action: 'copy', label: 'ICONS.COPY.NAME', value: ligature }
  ];
  if (kind === 'inline-svg' && svg && svgExportAllowed) {
    formats.push({ id: 'svg', action: 'download', label: 'ICONS.COPY.SVG', value: svg, mimeType: 'image/svg+xml', fileName: `${ligature}.svg` });
  }
  return formats;
};

describe('adapter normalization (property)', () => {
  it('covers the 14 configured collection IDs', () => {
    expect(configuredCollections.length).toBe(14);
    expect(new Set(configuredCollections.map(collection => collection.id)).size).toBe(14);
    for (const collection of allCollections) {
      const definition: CollectionDefinition = { id: collection.id, name: collection.id, author: 'a', format: collection.format, data: './x.json' };
      expect(getCollectionAdapter(definition)?.id).withContext(collection.id).toBe(collection.id);
    }
  });

  /**
   * Feature: icons-browser-redesign
   * Property 4: Adapter normalization preserves collection identity and render payload
   * Validates: Requirements 8.2, 8.3
   */
  it('preserves collection ID, identity, category, name, usage identifier, renderer kind/payload and derives Copy Formats from the same adapter', () => {
    fc.assert(
      fc.property(caseArbitrary, ({ collection, collectionName, categories, svgExportAllowed }) => {
        const definition: CollectionDefinition = {
          id: collection.id, name: collectionName, author: 'author', format: collection.format, data: `./${collection.id}.json`
        };
        const adapter = getCollectionAdapter(definition)!;
        const source = { categories };
        const capabilities = { svgExportAllowed };

        const parsed = adapter.parse(definition, source, capabilities);
        if (!('categories' in parsed)) throw new Error(`valid source rejected: ${JSON.stringify(parsed)}`);
        expect(parsed.skipped).toBe(0);
        expect(parsed.diagnostics).toEqual([]);

        const normalized: NormalizedCategory[] = toCatalogEntries(definition, adapter, source, capabilities);
        expect(normalized).toEqual(parsed.categories);
        expect(normalized.length).toBe(categories.length);

        normalized.forEach((category, categoryIndex) => {
          const sourceCategory = categories[categoryIndex];
          expect(category.key).toBe(sourceCategory.key);
          expect(category.name).toBe(sourceCategory.name);
          expect(category.entries.length).toBe(sourceCategory.icons.length);

          category.entries.forEach((entry, iconIndex) => {
            const icon = sourceCategory.icons[iconIndex];
            expect(entry.id).toBe(`${collection.id}:${icon.id}`);
            expect(entry.collectionId).toBe(collection.id);
            expect(entry.collectionName).toBe(collectionName);
            expect(entry.category).toBe(sourceCategory.key);
            expect(entry.name).toBe(icon.name);
            expect(entry.ligature).toBe(icon.ligature);
            expect(entry.renderer.kind).toBe(adapter.rendererKind);

            const isSvg = collection.format === 'svg';
            expect(entry.renderer.value).toBe(isSvg ? icon.svg! : icon.ligature);
            expect(entry.sourceSvg).toBe(isSvg ? icon.svg : undefined);
            expect(entry.copyFormats).toEqual(
              expectedCopyFormats(adapter.rendererKind, entry.renderer.value, icon.ligature, entry.sourceSvg, svgExportAllowed));
          });
        });
      }),
      { numRuns: 200 }
    );
  });
});
