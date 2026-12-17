import { SearchPipe } from './search.pipe';

describe('SearchPipe', () => {
  const pipe = new SearchPipe();
  const items = [
    { keywords: ['house', 'building'] },
    { keywords: ['find'] }
  ];

  it('returns everything for an empty term', () => {
    expect(pipe.transform(items, 'keywords', '')).toEqual(items);
  });

  it('matches case-insensitively inside keyword lists', () => {
    expect(pipe.transform(items, 'keywords', 'HOU')).toEqual([items[0]]);
  });

  it('does not throw on regex characters', () => {
    expect(() => pipe.transform(items, 'keywords', '(')).not.toThrow();
  });
});
