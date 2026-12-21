import * as fc from 'fast-check';
import { AdapterResult, CatalogEntry, CollectionDefinition } from '../models/catalog';
import { CollectionProvenance, ProvenanceStatus } from '../models/collection-provenance';
import { exposedCollectionEntries, isCollectionLoadEligible, isCollectionSearchable } from './icon-eligibility';

const collectionIds = [
  'material-filled', 'material-outlined', 'material-round', 'material-sharp', 'mdi', 'fa',
  'fa6-solid', 'fa6-regular', 'fa6-brands', 'lucide', 'tabler', 'heroicons', 'phosphor', 'bootstrap'
];

const statusArbitrary = fc.constantFrom<ProvenanceStatus>('verified', 'unverified', 'disallowed');
// Missing, blank and real paths.
const dataPathArbitrary = fc.constantFrom('', '   ', 'src/assets/config/icons/x.json');

function entryFor(collectionId: string, index: number): CatalogEntry {
  return {
    id: `${collectionId}:${index}`,
    collectionId,
    collectionName: collectionId,
    libraryName: collectionId,
    category: 'test',
    name: `icon ${index}`,
    ligature: `icon_${index}`,
    renderer: { kind: 'ligature', value: `icon_${index}` },
    copyFormats: [{ id: 'name', action: 'copy', label: 'name', value: `icon_${index}` }]
  };
}

const adapterResultArbitrary = (collectionId: string): fc.Arbitrary<AdapterResult | null> =>
  fc.oneof(
    fc.constant<AdapterResult | null>(null),
    fc.constant<AdapterResult | null>({
      ok: false,
      error: { code: 'unsupported-format', message: 'unsupported' }
    }),
    fc.integer({ min: 1, max: 5 }).map<AdapterResult | null>(count => ({
      ok: true,
      categories: [{
        key: 'test',
        name: 'test',
        entries: Array.from({ length: count }, (_, index) => entryFor(collectionId, index))
      }],
      skipped: 0,
      diagnostics: []
    }))
  );

const scenarioArbitrary = fc.constantFrom(...collectionIds).chain(collectionId =>
  fc.record({
    collectionId: fc.constant(collectionId),
    // `null` models a collection with no provenance record at all.
    provenanceStatus: fc.option(statusArbitrary, { nil: null }),
    data: dataPathArbitrary,
    bundlingPermitted: fc.boolean(),
    adapterResult: adapterResultArbitrary(collectionId)
  })
);

describe('collection eligibility (property)', () => {
  /**
   * **Property 7: Collection eligibility fails closed**
   * **Validates: Requirements 6.3, 6.5, 6.6, 8.4**
   */
  it('loads only with verified provenance, permitted bundling and a data path; searches only after adapter validation', () => {
    fc.assert(
      fc.property(scenarioArbitrary, scenario => {
        const definition: CollectionDefinition = {
          id: scenario.collectionId,
          name: scenario.collectionId,
          author: 'author',
          format: 'svg',
          data: scenario.data
        };
        const provenance: CollectionProvenance | null = scenario.provenanceStatus === null
          ? null
          : {
              collectionId: scenario.collectionId,
              dataPath: scenario.data || null,
              sourceUrl: null,
              version: null,
              license: null,
              licenseUrl: null,
              attribution: null,
              verifiedOn: null,
              status: scenario.provenanceStatus,
              rendererKind: 'inline-svg',
              svgExportAllowed: true
            };

        const expectedLoadable =
          scenario.provenanceStatus === 'verified' && scenario.bundlingPermitted && scenario.data.trim() !== '';
        const expectedSearchable = expectedLoadable && scenario.adapterResult?.ok === true;

        expect(isCollectionLoadEligible(provenance, definition, scenario.bundlingPermitted)).toBe(expectedLoadable);
        expect(isCollectionSearchable(provenance, definition, scenario.bundlingPermitted, scenario.adapterResult))
          .toBe(expectedSearchable);

        // Searchable implies load-eligible; never the reverse for failed or missing adapter output.
        const exposed = exposedCollectionEntries(provenance, definition, scenario.bundlingPermitted, scenario.adapterResult);
        if (expectedSearchable) {
          expect(exposed.length).toBeGreaterThan(0);
        } else {
          // Fail closed: no entries, hence no copy/export actions.
          expect(exposed).toEqual([]);
          expect(exposed.flatMap(entry => entry.copyFormats)).toEqual([]);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('fails closed when the provenance record belongs to another collection', () => {
    const definition: CollectionDefinition = { id: 'lucide', name: 'Lucide', author: 'a', format: 'svg', data: 'x.json' };
    const provenance: CollectionProvenance = {
      collectionId: 'tabler', dataPath: 'x.json', sourceUrl: null, version: null, license: null, licenseUrl: null,
      attribution: null, verifiedOn: null, status: 'verified', rendererKind: 'inline-svg', svgExportAllowed: true
    };
    expect(isCollectionLoadEligible(provenance, definition, true)).toBeFalse();
  });
});
