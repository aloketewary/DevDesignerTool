/** The least a pairing needs to know about a catalog family. */
export interface PairingFont {
  readonly family: string;
  readonly category: string;
}

/**
 * Well-known heading and body combinations, as `[heading, body]`. Families are Google Fonts names and are
 * only suggested when the catalog has them.
 */
const PAIRS: ReadonlyArray<readonly [heading: string, body: string]> = [
  ['Playfair Display', 'Source Sans 3'],
  ['Playfair Display', 'Lato'],
  ['Playfair Display', 'Inter'],
  ['Montserrat', 'Merriweather'],
  ['Montserrat', 'Open Sans'],
  ['Montserrat', 'Roboto'],
  ['Oswald', 'Lato'],
  ['Oswald', 'Open Sans'],
  ['Raleway', 'Merriweather'],
  ['Raleway', 'Open Sans'],
  ['Poppins', 'Inter'],
  ['Poppins', 'Lora'],
  ['Poppins', 'Open Sans'],
  ['Roboto Slab', 'Roboto'],
  ['Lora', 'Roboto'],
  ['Lora', 'Open Sans'],
  ['Merriweather', 'Open Sans'],
  ['Merriweather', 'Source Sans 3'],
  ['DM Serif Display', 'DM Sans'],
  ['Space Grotesk', 'Inter'],
  ['Fraunces', 'Inter'],
  ['Bitter', 'Inter'],
  ['Rubik', 'Karla'],
  ['Libre Baskerville', 'Source Sans 3'],
  ['Cormorant Garamond', 'Montserrat'],
  ['IBM Plex Serif', 'IBM Plex Sans'],
  ['PT Serif', 'PT Sans'],
  ['Work Sans', 'Libre Baskerville'],
  ['Inter', 'Lora'],
  ['Inter', 'Merriweather']
];

/** Display-friendly headings offered when no curated pair names the body font, split by the style they contrast with. */
const SERIF_HEADINGS = ['Playfair Display', 'Lora', 'Merriweather', 'DM Serif Display', 'Fraunces', 'Roboto Slab'] as const;
const SANS_HEADINGS = ['Montserrat', 'Poppins', 'Space Grotesk', 'Raleway', 'Oswald', 'Rubik'] as const;

/**
 * Heading fonts that suit a body font, best first. Curated pairs come first, then a contrasting style
 * (serif headings over a sans body, sans headings over a serif or monospace body). Only families in the
 * catalog are returned, never the body font itself.
 */
export function suggestHeadings(body: PairingFont, catalog: readonly PairingFont[], limit = 4): string[] {
  const available = new Set(catalog.map(font => font.family));
  const suggestions: string[] = [];
  const add = (family: string): void => {
    if (family !== body.family && available.has(family) && !suggestions.includes(family)) {
      suggestions.push(family);
    }
  };
  PAIRS.filter(([, partner]) => partner === body.family).forEach(([heading]) => add(heading));
  const contrast = body.category === 'serif' ? SANS_HEADINGS : SERIF_HEADINGS;
  contrast.forEach(add);
  return suggestions.slice(0, limit);
}
