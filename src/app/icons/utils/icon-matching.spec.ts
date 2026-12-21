import * as fc from 'fast-check';
import { CatalogEntry, buildCopyFormats, normalizeIconName, searchConcepts } from './icon-matching';

const nameAlphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 _-';
const nameCharacterArbitrary = fc.integer({ min: 0, max: nameAlphabet.length - 1 }).map(index => nameAlphabet[index]);
const nameTextArbitrary = fc.array(nameCharacterArbitrary, { maxLength: 24 }).map(characters => characters.join(''));
const iconNameArbitrary = fc.tuple(
  fc.constantFrom('', 'fa-', 'fa_', 'FA-', 'fa-fa-'),
  nameTextArbitrary
).map(([prefix, suffix]) => `${prefix}${suffix}`);

const collectionIds = [
  'material-filled', 'material-outlined', 'material-round', 'material-sharp',
  'mdi', 'fa', 'fa6-solid', 'fa6-regular', 'fa6-brands',
  'lucide', 'tabler', 'heroicons', 'phosphor', 'bootstrap'
] as const;

const entryForCollection = (collectionId: string) => fc.record({
  category: nameTextArbitrary,
  name: iconNameArbitrary,
  ligature: iconNameArbitrary
}).map((entry): CatalogEntry => ({
  ...entry,
  id: collectionId,
  collectionId,
  collectionName: collectionId,
  libraryName: collectionId,
  renderer: { kind: 'ligature', value: entry.ligature },
  copyFormats: []
}));

const entryArbitrary = fc.constantFrom(...collectionIds).chain(entryForCollection);

/** Entries get unique ids (`${collectionId}:${index}`) so each can be counted exactly once. */
const withUniqueIds = (entries: CatalogEntry[]): CatalogEntry[] =>
  entries.map((entry, index) => ({ ...entry, id: `${entry.collectionId}:${index}` }));

const entriesArbitrary: fc.Arbitrary<CatalogEntry[]> = fc.oneof(
  fc.constant([] as CatalogEntry[]),
  fc.array(entryArbitrary, { maxLength: 30 }),
  // Every one of the 14 collection IDs is present at least once.
  fc.tuple(
    fc.tuple(...collectionIds.map(entryForCollection)),
    fc.array(entryArbitrary, { maxLength: 16 })
  ).map(([perCollection, remaining]) => [...perCollection, ...remaining])
).map(withUniqueIds);

/** Random text, or a substring of a generated entry's name/ligature (with optional case/separator variation) so non-empty matches occur often. */
const searchTermFor = (entries: CatalogEntry[]): fc.Arbitrary<string> => {
  const random = nameTextArbitrary;
  if (entries.length === 0) return random;
  const fromEntry = fc.tuple(
    fc.constantFrom(...entries),
    fc.constantFrom('name', 'ligature'),
    fc.nat(30),
    fc.nat(30),
    fc.constantFrom('same', 'upper', 'dash', 'fa-')
  ).map(([entry, field, i, j, variant]) => {
    const text = field === 'name' ? entry.name : entry.ligature;
    const start = Math.min(i, text.length);
    const slice = text.slice(start, start + j);
    switch (variant) {
      case 'upper': return slice.toUpperCase();
      case 'dash': return slice.replace(/_/g, '-');
      case 'fa-': return `fa-${slice}`;
      default: return slice;
    }
  });
  return fc.oneof(random, fromEntry, fc.constant(''));
};

const entriesWithTermArbitrary = entriesArbitrary.chain(entries =>
  searchTermFor(entries).map(term => ({ entries, term })));

const entryMultiset = (entries: readonly CatalogEntry[]): string[] =>
  entries.map(entry => JSON.stringify(entry)).sort();

describe('icon-matching', () => {
  const entries: CatalogEntry[] = [
    {
      id: 'material:arrow_forward',
      collectionId: 'material',
      collectionName: 'Google Material Icons',
      libraryName: 'Material Icons',
      category: 'action',
      name: 'Arrow Forward',
      ligature: 'arrow_forward',
      renderer: { kind: 'ligature', value: 'arrow_forward' },
      copyFormats: [
        { id: 'html', action: 'copy', label: 'ICONS.COPY.HTML', value: '<i class="material-icons">arrow_forward</i>' },
        { id: 'name', action: 'copy', label: 'ICONS.COPY.NAME', value: 'arrow_forward' }
      ]
    },
    {
      id: 'fa:fa-home',
      collectionId: 'fa',
      collectionName: 'Font Awesome 4.7.0',
      libraryName: 'Font Awesome 4.7',
      category: 'all',
      name: 'Home',
      ligature: 'fa-home',
      renderer: { kind: 'font-class', value: 'fa-home' },
      copyFormats: [
        { id: 'html', action: 'copy', label: 'ICONS.COPY.HTML', value: '<i class="fa fa-home" aria-hidden="true"></i>' },
        { id: 'name', action: 'copy', label: 'ICONS.COPY.NAME', value: 'fa-home' }
      ]
    }
  ];

  it('normalizes the fa-500px prefix', () => {
    expect(normalizeIconName('fa-500px')).toBe('500px');
  });

  it('matches arrow_forward when searching for arrow', () => {
    const matches = searchConcepts(entries, 'arrow');

    expect(matches.flatMap(match => match.entries)).toEqual([entries[0]]);
  });

  it('returns every entry for an empty search term', () => {
    const matches = searchConcepts(entries, '');

    expect(matches.flatMap(match => match.entries)).toEqual(entries);
  });

  // Feature: icons-browser-redesign, Property 1: Search matches the reference model
  // For any entries across all 14 collection IDs and any term, searchConcepts returns exactly the entries
  // whose normalized name or ligature contains the normalized term (every entry when the term is empty),
  // each exactly once. Entries of collections absent from the input are never returned.
  // **Validates: Requirements 1.1, 1.2, 1.7**
  it('Property 1: search matches the reference model across all 14 collection IDs', () => {
    fc.assert(
      fc.property(entriesWithTermArbitrary, ({ entries: generatedEntries, term }) => {
        const normalizedTerm = normalizeIconName(term);
        const expected = generatedEntries.filter(entry => normalizedTerm.length === 0
          || normalizeIconName(entry.name).includes(normalizedTerm)
          || normalizeIconName(entry.ligature).includes(normalizedTerm));
        const actual = searchConcepts(generatedEntries, term).flatMap(match => match.entries);

        expect(entryMultiset(actual)).toEqual(entryMultiset(expected));
        expect(new Set(actual.map(entry => entry.id)).size).toBe(actual.length);

        const inputCollections = new Set(generatedEntries.map(entry => entry.collectionId));
        expect(actual.every(entry => inputCollections.has(entry.collectionId))).toBeTrue();
        if (normalizedTerm.length === 0) {
          expect(actual.length).toBe(generatedEntries.length);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('does not offer SVG format for Font Awesome', () => {
    const formats = buildCopyFormats(entries[1]);

    expect(formats.map(format => format.id)).not.toContain('svg');
  });
});
