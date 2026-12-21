import { sourceLabel, sourceOf } from '../font-source';
import { FontsData } from '../models/fonts-data';
import { fontStylesheetUrls } from '../../kit/utils/project-kit';

const JSDELIVR = 'https://cdn.jsdelivr.net/fontsource/fonts';

/** File formats offered for download. Fontsource serves both for every family. */
export const DOWNLOAD_FORMATS = ['woff2', 'ttf'] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];

export interface DownloadVariant {
  /** Catalog name: `regular`, `italic`, `700`, `700italic`. */
  readonly variant: string;
  readonly weight: number;
  readonly italic: boolean;
  /** Text for the chip, for example `700 italic`. */
  readonly label: string;
}

/** Every weight and style the catalog lists for the family, upright first and then by weight. */
export function downloadVariants(font: Pick<FontsData, 'variants'>): DownloadVariant[] {
  const found = (font.variants ?? []).map(variant => {
    const italic = variant.includes('italic');
    const digits = variant.replace('italic', '');
    const weight = digits === '' || digits === 'regular' ? 400 : Number(digits);
    return { variant, weight, italic, label: `${weight}${italic ? ' italic' : ''}` };
  });
  return found
    .filter(entry => Number.isFinite(entry.weight))
    .sort((a, b) => Number(a.italic) - Number(b.italic) || a.weight - b.weight);
}

/** True for families whose files we can fetch ourselves. Fontshare files are only offered from its own site. */
export function canDownloadFiles(font: FontsData): boolean {
  return sourceOf(font) !== 'fontshare' && !!font.slug && !!subsetOf(font);
}

/** The subset the catalog's preview file uses, read from its URL, for example `latin` in `latin-400-normal.woff2`. */
export function subsetOf(font: FontsData): string | null {
  return /\/([a-z0-9-]+)-\d+-(?:normal|italic)\.woff2$/.exec(font.files?.regular ?? '')?.[1] ?? null;
}

/** URL of one file on jsDelivr, or null when the family is not downloadable from here. */
export function fontFileUrl(font: FontsData, variant: DownloadVariant, format: DownloadFormat, subsetName?: string): string | null {
  const subset = subsetName ?? subsetOf(font);
  if (!canDownloadFiles(font) || !subset) {
    return null;
  }
  return `${JSDELIVR}/${font.slug}@latest/${subset}-${variant.weight}-${variant.italic ? 'italic' : 'normal'}.${format}`;
}

/** URL of the regular file for another subset of the family, for example its Japanese or Devanagari glyphs. */
export function subsetRegularUrl(font: FontsData, subset: string): string | null {
  const regular = font.files?.regular;
  if (!canDownloadFiles(font) || !regular) {
    return null;
  }
  return regular.replace(/\/[a-z0-9-]+(-\d+-(?:normal|italic)\.woff2)$/, `/${subset}$1`);
}

export function fontFileName(font: FontsData, variant: DownloadVariant, format: DownloadFormat): string {
  const family = font.family.replace(/[^a-z0-9]+/gi, '');
  return `${family}-${variant.weight}${variant.italic ? 'Italic' : ''}.${format}`;
}

/** Page where the source offers the full family download, for every source. */
export function officialPageUrl(font: FontsData): string {
  switch (sourceOf(font)) {
    case 'fontshare':
      return `https://www.fontshare.com/fonts/${font.slug ?? ''}`;
    case 'fontsource':
      return `https://fontsource.org/fonts/${font.slug ?? ''}`;
    default:
      return `https://fonts.google.com/specimen/${encodeURIComponent(font.family).replace(/%20/g, '+')}`;
  }
}

/** Text file that travels with downloaded font files, so the license and origin stay with them. */
export function fontNotice(font: FontsData): string {
  return [
    font.family,
    `Source: ${sourceLabel(sourceOf(font))} (${officialPageUrl(font)})`,
    `License: ${font.license || 'see the source page'}`,
    '',
    'Fetched with Dev Designer Tool. The license of the font applies to these files.',
    ''
  ].join('\n');
}

export interface EmbedSnippet {
  readonly id: 'link' | 'import' | 'css' | 'npm';
  readonly code: string;
}

/** Ready-to-paste ways to use the font. The npm snippet only exists for families Fontsource packages. */
export function embedSnippets(font: FontsData): EmbedSnippet[] {
  const urls = fontStylesheetUrls(font);
  const stack = `'${font.family}', ${font.category === 'monospace' || font.category === 'serif' ? font.category : 'sans-serif'}`;
  const snippets: EmbedSnippet[] = [
    { id: 'link', code: urls.map(url => `<link rel="stylesheet" href="${url}">`).join('\n') },
    { id: 'import', code: urls.map(url => `@import url('${url}');`).join('\n') },
    { id: 'css', code: `font-family: ${stack};` }
  ];
  if (sourceOf(font) !== 'fontshare' && font.slug) {
    snippets.push({ id: 'npm', code: `npm install @fontsource/${font.slug}\n\nimport '@fontsource/${font.slug}';` });
  }
  return snippets;
}
