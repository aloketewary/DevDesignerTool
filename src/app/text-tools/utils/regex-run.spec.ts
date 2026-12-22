import { highlightSegments, MAX_MATCHES, runRegex } from './regex-run';

const run = (pattern: string, text: string, flags = 'g', replacement: string | null = null) =>
  runRegex({ pattern, flags, text, replacement });
const matchesOf = (response: ReturnType<typeof run>) => {
  if (!response.ok) {
    throw new Error('expected a result');
  }
  return response;
};

describe('runRegex', () => {
  it('finds every match with its position when g is set', () => {
    const { matches } = matchesOf(run('\\d+', 'a1 b22 c333'));
    expect(matches.map(match => [match.text, match.index, match.end])).toEqual([['1', 1, 2], ['22', 4, 6], ['333', 8, 11]]);
  });

  it('finds only the first match without g', () => {
    const { matches } = matchesOf(run('\\d+', 'a1 b22', ''));
    expect(matches.map(match => match.text)).toEqual(['1']);
  });

  it('reports numbered groups, with null for a group that did not take part', () => {
    const { matches } = matchesOf(run('(a)|(b)', 'b'));
    expect(matches[0].groups).toEqual([null, 'b']);
  });

  it('reports named groups in pattern order', () => {
    const { matches } = matchesOf(run('(?<year>\\d{4})-(?<month>\\d{2})', 'on 2024-05-01'));
    expect(matches[0].named).toEqual([{ name: 'year', value: '2024' }, { name: 'month', value: '05' }]);
    expect(matches[0].groups).toEqual(['2024', '05']);
  });

  it('honors the i, m and s flags', () => {
    expect(matchesOf(run('abc', 'ABC', 'gi')).matches.length).toBe(1);
    expect(matchesOf(run('^b', 'a\nb', 'gm')).matches.length).toBe(1);
    expect(matchesOf(run('a.b', 'a\nb', 'gs')).matches.length).toBe(1);
    expect(matchesOf(run('a.b', 'a\nb', 'g')).matches.length).toBe(0);
  });

  it('returns no matches for text that does not match', () => {
    expect(matchesOf(run('x', 'abc')).matches).toEqual([]);
  });

  it('steps past empty matches instead of looping', () => {
    const { matches } = matchesOf(run('x*', 'ab'));
    expect(matches.map(match => match.index)).toEqual([0, 1, 2]);
  });

  it('reports a syntax error with the engine message', () => {
    const response = run('(', 'a');
    expect(response.ok).toBeFalse();
    expect(response.ok === false && response.kind === 'syntax' && response.message).toContain('Invalid regular expression');
  });

  it('stops collecting after the cap and says so', () => {
    const response = matchesOf(run('.', 'a'.repeat(MAX_MATCHES + 5)));
    expect(response.matches.length).toBe(MAX_MATCHES);
    expect(response.truncated).toBeTrue();
  });

  it('does not run a replacement unless one is given', () => {
    expect(matchesOf(run('a', 'aa')).replaced).toBeNull();
  });

  it('replaces every match with g, using group references', () => {
    expect(matchesOf(run('(\\w)(\\d)', 'a1 b2', 'g', '$2$1')).replaced).toBe('1a 2b');
    expect(matchesOf(run('(?<n>\\d)', 'a1 b2', 'g', '<$<n>>')).replaced).toBe('a<1> b<2>');
  });

  it('replaces only the first match without g, and an empty replacement deletes', () => {
    expect(matchesOf(run('a', 'aaa', '', 'b')).replaced).toBe('baa');
    expect(matchesOf(run('a', 'aaa', 'g', '')).replaced).toBe('');
  });
});

describe('highlightSegments', () => {
  it('splits the text into plain and matched parts', () => {
    const { matches } = matchesOf(run('\\d+', 'a1 b22!'));
    expect(highlightSegments('a1 b22!', matches)).toEqual([
      { text: 'a', match: -1 },
      { text: '1', match: 0 },
      { text: ' b', match: -1 },
      { text: '22', match: 1 },
      { text: '!', match: -1 },
    ]);
  });

  it('skips empty matches', () => {
    const { matches } = matchesOf(run('x*', 'ab'));
    expect(highlightSegments('ab', matches)).toEqual([{ text: 'ab', match: -1 }]);
  });

  it('returns the text whole when nothing matches', () => {
    expect(highlightSegments('abc', [])).toEqual([{ text: 'abc', match: -1 }]);
  });
});
