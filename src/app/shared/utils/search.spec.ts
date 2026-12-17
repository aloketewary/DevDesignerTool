import { filterByTerm } from './search';

describe('filterByTerm', () => {
  const items = [
    { name: 'home', keywords: ['house', 'building'] },
    { name: 'search', keywords: ['find'] }
  ];

  it('returns everything for an empty term', () => {
    expect(filterByTerm(items, ['keywords'], '')).toEqual(items);
  });

  it('matches case-insensitively inside keyword lists and plain fields', () => {
    expect(filterByTerm(items, ['keywords'], 'HOU')).toEqual([items[0]]);
    expect(filterByTerm(items, ['name'], 'sea')).toEqual([items[1]]);
  });

  it('does not throw on regex characters and tolerates missing lists', () => {
    expect(() => filterByTerm(items, ['keywords'], '(')).not.toThrow();
    expect(filterByTerm(undefined, ['keywords'], 'a')).toEqual([]);
  });
});
