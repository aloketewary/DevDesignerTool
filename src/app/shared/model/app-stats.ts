/** Counts and preview samples written by scripts/generate-app-stats.mjs (app_stats.json). */
export interface AppStats {
  readonly generatedFrom: readonly string[];
  readonly version: string;
  readonly icons: {
    readonly total: number;
    readonly libraries: number;
    readonly listed: number;
    readonly sample: readonly string[];
  };
  readonly fonts: {
    readonly families: number;
    readonly sample: readonly string[];
  };
  readonly colors: {
    readonly palettes: number;
    readonly swatches: readonly { readonly name: string; readonly hex: string }[];
  };
}
