import { CollectionProvenance, RendererKind } from './collection-provenance';

export type { ProvenanceStatus, RendererKind } from './collection-provenance';
export type CollectionStatus = 'loading' | 'ready' | 'error' | 'unavailable';

/** One `icons_list.json` item, reduced to the fields the catalog needs. IDs stay plain strings. */
export interface CollectionDefinition {
  id: string;
  name: string;
  author: string;
  /** Format hint from `icons_list.json` (`svg`, `fa`, `ligature`). A hint only, never proof the data is valid. */
  format: string;
  data: string;
}

export interface CopyFormat {
  id: 'html' | 'name' | 'svg' | 'react' | 'android' | 'flutter';
  action: 'copy' | 'download';
  label: string;
  value: string;
  mimeType?: string;
  fileName?: string;
}

export interface CatalogEntry {
  /** `${collectionId}:${sourceId}`, unique across collections. */
  id: string;
  collectionId: string;
  collectionName: string;
  libraryName: string;
  category: string;
  name: string;
  /** Exact source usage identifier (ligature, class name or slug). */
  ligature: string;
  renderer: { kind: RendererKind; value: string };
  /** Source SVG markup, present only for inline-svg entries. */
  sourceSvg?: string;
  copyFormats: CopyFormat[];
}

export interface NormalizedCategory {
  key: string;
  name: string;
  entries: CatalogEntry[];
}

export interface ConceptMatch {
  key: string;
  entries: CatalogEntry[];
  isCrossCollection: boolean;
}

/** Capabilities taken from the verified provenance record, never from the data file. */
export type CollectionCapabilities = Pick<CollectionProvenance, 'svgExportAllowed'>;

export type AdapterErrorCode =
  | 'unsupported-format'
  | 'malformed-source'
  | 'malformed-category'
  | 'no-valid-entries';

export interface AdapterError {
  code: AdapterErrorCode;
  message: string;
}

export type AdapterResult =
  | { ok: true; categories: NormalizedCategory[]; skipped: number; diagnostics: string[] }
  | { ok: false; error: AdapterError };

/** Validates and normalizes one source family. Accepts `unknown` and fails closed. */
export interface CollectionSourceAdapter {
  readonly id: string;
  /** `icons_list.json` format hint this adapter accepts. */
  readonly format: string;
  readonly rendererKind: RendererKind;
  parse(collection: CollectionDefinition, source: unknown, capabilities?: CollectionCapabilities): AdapterResult;
}

export class CollectionAdapterError extends Error {
  constructor(readonly collectionId: string, readonly error: AdapterError) {
    super(`${collectionId}: ${error.message}`);
    this.name = 'CollectionAdapterError';
  }
}
