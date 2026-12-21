export type ProvenanceStatus = 'verified' | 'unverified' | 'disallowed';
export type RendererKind = 'inline-svg' | 'font-class' | 'ligature';

/** One record of `src/assets/config/icon_sources.json`, joined to `icons_list.json` by `collectionId`. */
export interface CollectionProvenance {
  collectionId: string;
  /** Repository path of the bundled data file; its presence does not imply verification. */
  dataPath: string | null;
  sourceUrl: string | null;
  version: string | null;
  license: string | null;
  licenseUrl: string | null;
  attribution: string | null;
  verifiedOn: string | null;
  status: ProvenanceStatus;
  unavailableReason?: string;
  rendererKind: RendererKind;
  svgExportAllowed: boolean;
}
