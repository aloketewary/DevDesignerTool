import { PairingFont, suggestHeadings } from './font-pairing';

const catalog: PairingFont[] = [
  'Roboto', 'Inter', 'Lora', 'Montserrat', 'Roboto Slab', 'Playfair Display', 'Merriweather', 'Poppins',
  'Space Grotesk', 'Raleway', 'Oswald', 'Rubik', 'Fraunces', 'DM Serif Display'
].map(family => ({ family, category: ['Lora', 'Merriweather', 'Playfair Display', 'Roboto Slab', 'Fraunces', 'DM Serif Display'].includes(family) ? 'serif' : 'sans-serif' }));

describe('suggestHeadings', () => {
  it('lists curated headings for the body font first', () => {
    const result = suggestHeadings({ family: 'Roboto', category: 'sans-serif' }, catalog);
    expect(result.slice(0, 3)).toEqual(['Montserrat', 'Roboto Slab', 'Lora']);
  });

  it('never suggests the body font and returns at most the limit', () => {
    const result = suggestHeadings({ family: 'Lora', category: 'serif' }, catalog, 3);
    expect(result.length).toBe(3);
    expect(result).not.toContain('Lora');
  });

  it('contrasts a serif body with sans headings when no pair is curated', () => {
    const result = suggestHeadings({ family: 'Fraunces', category: 'serif' }, catalog);
    expect(result).toEqual(['Montserrat', 'Poppins', 'Space Grotesk', 'Raleway']);
  });

  it('contrasts a sans body with serif headings when no pair is curated', () => {
    const result = suggestHeadings({ family: 'Rubik', category: 'sans-serif' }, catalog);
    expect(result).toEqual(['Playfair Display', 'Lora', 'Merriweather', 'DM Serif Display']);
  });

  it('skips families the catalog does not have', () => {
    const small = catalog.filter(font => ['Roboto', 'Lora'].includes(font.family));
    expect(suggestHeadings({ family: 'Roboto', category: 'sans-serif' }, small)).toEqual(['Lora']);
  });

  it('returns nothing for an empty catalog', () => {
    expect(suggestHeadings({ family: 'Roboto', category: 'sans-serif' }, [])).toEqual([]);
  });
});
