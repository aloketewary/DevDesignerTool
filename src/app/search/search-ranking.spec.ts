import { matchScore, normalizeTerm, rankMatches } from './search-ranking';

describe('search ranking', () => {
  it('treats underscores, hyphens and spaces alike', () => {
    expect(normalizeTerm('  Arrow_Back-Ios ')).toBe('arrow back ios');
  });

  it('scores exact above prefix above word start above contains above scattered words', () => {
    const scores = [
      matchScore('arrow', 'arrow'),
      matchScore('arrow-back', 'arrow'),
      matchScore('double-arrow', 'arrow'),
      matchScore('narrow', 'arrow'),
      matchScore('arrow-left-circle', 'circle left')
    ];
    expect(scores).toEqual([100, 80, 60, 40, 20]);
  });

  it('matches kebab and snake names against a spaced term', () => {
    expect(matchScore('arrow_back', 'arrow back')).toBe(100);
    expect(matchScore('arrow-back', 'arrow_back')).toBe(100);
  });

  it('scores 0 for no match and for an empty term', () => {
    expect(matchScore('home', 'zzz')).toBe(0);
    expect(matchScore('home', '  ')).toBe(0);
  });

  it('ranks best first, puts shorter names first on equal scores, and reports the total before the limit', () => {
    const names = ['narrow', 'arrow-back', 'arrow', 'double-arrow', 'home'];
    const ranked = rankMatches(names, 'arrow', name => name, 3);
    expect(ranked.items).toEqual(['arrow', 'arrow-back', 'double-arrow']);
    expect(ranked.total).toBe(4);
  });

  it('breaks score ties with the weight, then name length, then input order', () => {
    const items = [{ n: 'arrow-a', w: 1 }, { n: 'arrow-bb', w: 5 }, { n: 'arrow-c', w: 5 }, { n: 'arrow-d', w: 5 }];
    const ranked = rankMatches(items, 'arrow', item => item.n, 10, item => item.w);
    expect(ranked.items.map(item => item.n)).toEqual(['arrow-c', 'arrow-d', 'arrow-bb', 'arrow-a']);
  });
});
