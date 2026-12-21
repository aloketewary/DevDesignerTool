import { FontsData, FontSource } from './models/fonts-data';

export interface FontSourceInfo {
  readonly id: FontSource;
  readonly label: string;
  readonly url: string;
}

/** Sources in the order the filter lists them. */
export const FONT_SOURCES: readonly FontSourceInfo[] = [
  { id: 'google', label: 'Google Fonts', url: 'https://fonts.google.com/' },
  { id: 'fontsource', label: 'Fontsource', url: 'https://fontsource.org/' },
  { id: 'fontshare', label: 'Fontshare', url: 'https://www.fontshare.com/' }
];

/** The source of a family. Catalog records written before sources existed are Google Fonts. */
export function sourceOf(font: Pick<FontsData, 'source'>): FontSource {
  return font.source ?? 'google';
}

export function sourceLabel(source: FontSource): string {
  return FONT_SOURCES.find(info => info.id === source)?.label ?? source;
}
