import { CatalogEntry } from '../models/catalog';
import { isCatchAllCategory, MIN_POPULAR, pickPopular } from './icon-popular';

const entry = (name: string): CatalogEntry => ({
  id: `c:${name}`, collectionId: 'c', collectionName: 'C', libraryName: 'C', category: 'x', name, ligature: name,
  renderer: { kind: 'inline-svg', value: '<svg></svg>' }, copyFormats: []
});

describe('icon popular picks', () => {
  const names = ['home', 'search', 'settings', 'user', 'menu', 'close', 'add', 'check', 'zzz'];

  it('picks the common icons a collection has, in the popular order, ignoring the rest', () => {
    const picked = pickPopular([...names].reverse().map(entry));
    expect(picked.map(item => item.name)).toEqual(['home', 'search', 'settings', 'user', 'menu', 'close', 'add', 'check']);
  });

  it('matches names across separators and case, and keeps one entry per name', () => {
    const picked = pickPopular([entry('Arrow-Back'), entry('arrow_back'), ...names.slice(0, MIN_POPULAR).map(entry)]);
    expect(picked.filter(item => item.name.toLowerCase().includes('arrow')).length).toBe(1);
  });

  it('returns nothing for a collection with too few common icons', () => {
    expect(pickPopular(['home', 'search', 'zzz'].map(entry))).toEqual([]);
  });

  it('recognises the catch-all category by its key', () => {
    expect(isCatchAllCategory('more_icons')).toBeTrue();
    expect(isCatchAllCategory('more-icons')).toBeTrue();
    expect(isCatchAllCategory('More Icons')).toBeTrue();
    expect(isCatchAllCategory('action')).toBeFalse();
  });
});
