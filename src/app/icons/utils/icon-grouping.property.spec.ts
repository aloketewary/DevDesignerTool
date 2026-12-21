import * as fc from 'fast-check';
import { CatalogEntry } from '../models/catalog';
import { groupConceptMatches, normalizeIconName } from './icon-matching';

const collectionIds = [
  'material-filled', 'material-outlined', 'material-round', 'material-sharp', 'mdi', 'fa',
  'fa6-solid', 'fa6-regular', 'fa6-brands', 'lucide', 'tabler', 'heroicons', 'phosphor', 'bootstrap'
];

const nameAlphabet = 'abcXYZ019 _-';
const randomNameArbitrary = fc
  .array(fc.integer({ min: 0, max: nameAlphabet.length - 1 }).map(index => nameAlphabet[index]), { maxLength: 8 })
  .map(characters => characters.join(''));

// A small base pool with spelling variants forces key collisions across entries.
const variantArbitrary = fc.tuple(
  fc.constantFrom('', 'fa-', 'fa_', 'FA-', 'fa-fa-', ' '),
  fc.constantFrom('home', 'arrow-left', 'arrow_left', 'Search', 'user'),
  fc.constantFrom('', '-', '_', ' ')
).map(([prefix, base, suffix]) => `${prefix}${base}${suffix}`);

const nameArbitrary = fc.oneof({ weight: 3, arbitrary: variantArbitrary }, { weight: 1, arbitrary: randomNameArbitrary });

// Index-based ids keep every generated entry distinguishable, so the multiset check is exact.
const entriesArbitrary = fc
  .array(fc.record({ collectionId: fc.constantFrom(...collectionIds), name: nameArbitrary }), { maxLength: 40 })
  .map((items): CatalogEntry[] => items.map((item, index) => ({
    id: `${item.collectionId}:${index}`,
    collectionId: item.collectionId,
    collectionName: item.collectionId,
    libraryName: item.collectionId,
    category: 'test',
    name: item.name,
    ligature: item.name,
    renderer: { kind: 'ligature', value: item.name },
    copyFormats: []
  })));

describe('groupConceptMatches (property)', () => {
  /**
   * **Property 2: Grouping partitions entries by normalized name**
   * **Validates: Requirements 1.3**
   */
  it('partitions entries by normalized name', () => {
    fc.assert(
      fc.property(entriesArbitrary, entries => {
        const groups = groupConceptMatches(entries);

        // Input multiset is preserved exactly once.
        const groupedIds = groups.flatMap(group => group.entries.map(entry => entry.id)).sort();
        expect(groupedIds).toEqual(entries.map(entry => entry.id).sort());

        // Each group holds a single normalized key, equal to the group's key.
        for (const group of groups) {
          expect(group.entries.length).toBeGreaterThan(0);
          for (const entry of group.entries) {
            expect(normalizeIconName(entry.name)).toBe(group.key);
          }
        }

        // No two groups share a key.
        const keys = groups.map(group => group.key);
        expect(new Set(keys).size).toBe(keys.length);

        // isCrossCollection is true iff at least two distinct collection IDs occur.
        for (const group of groups) {
          const distinctCollections = new Set(group.entries.map(entry => entry.collectionId)).size;
          expect(group.isCrossCollection).toBe(distinctCollections >= 2);
        }
      }),
      { numRuns: 100 }
    );
  });
});
