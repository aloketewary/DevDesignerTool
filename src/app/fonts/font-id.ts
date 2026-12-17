import { FontsData } from './models/fonts-data';

/** URL segment for a family, for example `Open Sans` gives `open-sans`. Used as `fonts/:fontId`. */
export function fontId(family: string): string {
  return family.trim().toLowerCase().replace(/\s+/g, '-');
}

/** Finds the family whose id matches the URL segment. Returns undefined for an unknown id. */
export function findFontById(fonts: readonly FontsData[], id: string): FontsData | undefined {
  const wanted = id.toLowerCase();
  return fonts.find(font => fontId(font.family) === wanted);
}
