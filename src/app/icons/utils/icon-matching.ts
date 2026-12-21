import {
  CatalogEntry,
  CollectionAdapterError,
  CollectionCapabilities,
  CollectionDefinition,
  CollectionSourceAdapter,
  ConceptMatch,
  CopyFormat,
  NormalizedCategory
} from '../models/catalog';

export type {
  AdapterError,
  AdapterResult,
  CatalogEntry,
  CollectionCapabilities,
  CollectionDefinition,
  CollectionSourceAdapter,
  ConceptMatch,
  CopyFormat,
  NormalizedCategory
} from '../models/catalog';

/** Normalizes icon names using the shared cross-library matching rules. */
export function normalizeIconName(value: string): string {
  let normalized = value.trim().toLowerCase();
  normalized = normalized.replace(/[\s_-]+/g, '_');
  normalized = normalized.replace(/^_+/, '');
  normalized = normalized.replace(/^(?:fa_)+/, '');
  normalized = normalized.replace(/_+$/, '');
  return normalized;
}

/**
 * Validates `source` with the collection's adapter and returns its normalized categories.
 * Throws `CollectionAdapterError` when the source is malformed or unsupported, so callers can mark the collection unavailable.
 */
export function toCatalogEntries(
  collection: CollectionDefinition,
  adapter: CollectionSourceAdapter,
  source: unknown,
  capabilities?: CollectionCapabilities
): NormalizedCategory[] {
  const result = adapter.parse(collection, source, capabilities);
  if ('error' in result) throw new CollectionAdapterError(collection.id, result.error);
  return result.categories;
}

/** Flattens normalized categories into a single entry list. */
export function flattenCategories(categories: readonly NormalizedCategory[]): CatalogEntry[] {
  return categories.flatMap(category => category.entries);
}

/** Groups entries by normalized icon name, retaining their input order. */
export function groupConceptMatches(entries: readonly CatalogEntry[]): ConceptMatch[] {
  const groups = new Map<string, CatalogEntry[]>();

  for (const entry of entries) {
    const key = normalizeIconName(entry.name);
    const group = groups.get(key);
    if (group) {
      group.push(entry);
    } else {
      groups.set(key, [entry]);
    }
  }

  return Array.from(groups, ([key, groupedEntries]) => ({
    key,
    entries: groupedEntries,
    isCrossCollection: new Set(groupedEntries.map(entry => entry.collectionId)).size > 1
  }));
}

/** Searches normalized names and ligatures, then groups matching entries by name. */
export function searchConcepts(entries: readonly CatalogEntry[], term: string): ConceptMatch[] {
  const normalizedTerm = normalizeIconName(term);
  const matches = normalizedTerm.length === 0
    ? entries
    : entries.filter(entry =>
      normalizeIconName(entry.name).includes(normalizedTerm)
      || normalizeIconName(entry.ligature).includes(normalizedTerm));

  return groupConceptMatches(matches);
}

/** Returns a copy of the Copy Formats the entry's adapter derived from its renderer and verified collection capabilities. */
export function buildCopyFormats(entry: CatalogEntry): CopyFormat[] {
  return entry.copyFormats.map(format => ({ ...format }));
}
