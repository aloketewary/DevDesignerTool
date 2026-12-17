import { findFontById, fontId } from './font-id';
import { FontsData } from './models/fonts-data';

describe('font id', () => {
  it('turns a family name into a lowercase URL segment', () => {
    expect(fontId('Open Sans')).toBe('open-sans');
    expect(fontId('  ABeeZee ')).toBe('abeezee');
  });

  it('finds the family for an id, ignoring case, and returns undefined for an unknown id', () => {
    const list = [{ family: 'Open Sans' }, { family: 'Roboto' }] as FontsData[];
    expect(findFontById(list, 'open-sans')?.family).toBe('Open Sans');
    expect(findFontById(list, 'OPEN-SANS')?.family).toBe('Open Sans');
    expect(findFontById(list, 'nope')).toBeUndefined();
  });
});
