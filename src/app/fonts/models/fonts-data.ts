/** Where a font family comes from. A record without `source` is a Google Fonts family. */
export type FontSource = 'google' | 'fontsource' | 'fontshare';

export class FontsData {
    kind?: string;
    family: string;
    category: string;
    variants: Array<string>;
    subsets: Array<string>;
    version: string;
    lastModified: Date;
    files: FontObject;
    source?: FontSource;
    /** The family's id at its source, for example `open-sans`. It builds stylesheet URLs for the kit. */
    slug?: string;
    /** SPDX id or license name, for example `OFL-1.1`. */
    license?: string;
}

/** Preview file URLs by variant. The catalog stores only `regular`, which is all the app loads. */
export class FontObject {
    'regular'?: string;
    'italic'?: string;
    [variant: string]: string | undefined;
}
