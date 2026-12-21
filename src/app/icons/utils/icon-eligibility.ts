import { AdapterResult, CatalogEntry, CollectionDefinition } from '../models/catalog';
import { CollectionProvenance } from '../models/collection-provenance';

/**
 * Bundling is derived from the provenance record, never read from the data file: it is permitted only when
 * the record is `verified` and a license is recorded. `disallowed` and `unverified` records never permit it.
 */
export function isBundlingPermitted(provenance: CollectionProvenance | null | undefined): boolean {
  return (
    provenance != null &&
    provenance.status === 'verified' &&
    typeof provenance.license === 'string' &&
    provenance.license.trim().length > 0
  );
}

/** User-visible reason a collection cannot load, or `undefined` when it is load-eligible. */
export function collectionUnavailableReason(
  provenance: CollectionProvenance | null | undefined,
  definition: CollectionDefinition
): string | undefined {
  if (provenance == null || provenance.collectionId !== definition.id) {
    return 'No provenance record exists for this collection, so it is not verified.';
  }
  if (provenance.status !== 'verified') {
    return provenance.unavailableReason?.trim()
      || (provenance.status === 'disallowed'
        ? 'The license does not allow bundling this collection.'
        : 'Source, version, license or attribution is not verified.');
  }
  if (!isBundlingPermitted(provenance)) {
    return 'No license is recorded for this collection, so bundling is not permitted.';
  }
  if (typeof definition.data !== 'string' || definition.data.trim().length === 0) {
    return 'No data path is configured for this collection.';
  }
  return undefined;
}

/**
 * A collection may load only when its provenance record is verified for this collection, bundling is
 * permitted, and `icons_list.json` configures a data path. Anything else fails closed.
 */
export function isCollectionLoadEligible(
  provenance: CollectionProvenance | null | undefined,
  definition: CollectionDefinition,
  bundlingPermitted: boolean
): boolean {
  return (
    provenance != null &&
    provenance.collectionId === definition.id &&
    provenance.status === 'verified' &&
    bundlingPermitted === true &&
    typeof definition.data === 'string' &&
    definition.data.trim().length > 0
  );
}

/** Searchable only when load-eligible and the source adapter validated the loaded input. */
export function isCollectionSearchable(
  provenance: CollectionProvenance | null | undefined,
  definition: CollectionDefinition,
  bundlingPermitted: boolean,
  adapterResult: AdapterResult | null | undefined
): boolean {
  return isCollectionLoadEligible(provenance, definition, bundlingPermitted) && adapterResult?.ok === true;
}

/** Entries a collection exposes to search and copy/export; empty unless the collection is searchable. */
export function exposedCollectionEntries(
  provenance: CollectionProvenance | null | undefined,
  definition: CollectionDefinition,
  bundlingPermitted: boolean,
  adapterResult: AdapterResult | null | undefined
): CatalogEntry[] {
  if (!adapterResult?.ok || !isCollectionSearchable(provenance, definition, bundlingPermitted, adapterResult)) {
    return [];
  }
  return adapterResult.categories.flatMap(category => category.entries);
}
