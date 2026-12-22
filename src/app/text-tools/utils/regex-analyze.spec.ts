import { analyzeRegex } from './regex-analyze';
import { parseRegex } from './regex-ast';
import { explainRegex } from './regex-explain';
import { findRedos } from './regex-redos';
import { REGEX_PRESETS } from './regex-presets';
import { groupSegments, runRegex } from './regex-run';

const steps = (pattern: string, flags = '') => explainRegex(parseRegex(pattern, flags), pattern, flags).map(step => `${'  '.repeat(step.depth)}${step.source} | ${step.text}`);
const risks = (pattern: string, flags = '') => findRedos(parseRegex(pattern, flags), pattern);
const kinds = (pattern: string) => risks(pattern).map(finding => finding.kind);

describe('parseRegex and explainRegex', () => {
  it('explains literals, shorthands and quantifiers in plain English', () => {
    expect(steps('^\\d{3}-[a-z]+$')).toEqual([
      '^ | Match at the start of the text',
      '\\d{3} | Match a digit (0-9), exactly 3 times',
      '- | Match the character "-"',
      '[a-z]+ | Match one character from: a to z, one or more times, as many as possible',
      '$ | Match at the end of the text',
    ]);
  });

  it('joins literal runs but keeps a quantified letter apart', () => {
    expect(steps('abc?d')).toEqual(['ab | Match the text "ab"', 'c? | Match the character "c", optionally (zero or one time)', 'd | Match the character "d"']);
  });

  it('describes the groups and indents what is inside them', () => {
    expect(steps('(?<year>\\d{4})(?:-\\d\\d)?(?=x)')).toEqual([
      '(?<year>\\d{4}) | Capture group 1 named "year":',
      '  \\d{4} | Match a digit (0-9), exactly 4 times',
      '(?:-\\d\\d)? | Non-capturing group, repeated optionally (zero or one time):',
      '  - | Match the character "-"',
      '  \\d | Match a digit (0-9)',
      '  \\d | Match a digit (0-9)',
      '(?=x) | Look ahead: what follows must match:',
      '  x | Match the character "x"',
    ]);
  });

  it('lists alternatives and back references', () => {
    expect(steps('(a|bc)\\1')).toEqual([
      '(a|bc) | Capture group 1, one of 2 alternatives:',
      '  a | Alternative 1 of 2:',
      '    a | Match the character "a"',
      '  bc | Alternative 2 of 2:',
      '    bc | Match the text "bc"',
      '\\1 | Match the same text as capture group 1',
    ]);
  });

  it('follows the flags', () => {
    expect(steps('^.$', 'ms')).toEqual([
      '^ | Match at the start of a line',
      '. | Match any character, including line breaks',
      '$ | Match at the end of a line',
    ]);
  });

  it('reads classes with escapes, negation and a trailing dash', () => {
    expect(steps('[^\\s,;-]')[0]).toBe('[^\\s,;-] | Match any character except: whitespace, ,, ;, -');
    expect(steps('[\\d_]')[0]).toBe('[\\d_] | Match one character from: digits, _');
  });

  it('keeps a lone brace and bracket literal', () => {
    expect(steps('a{b]')).toEqual(['a{b] | Match the text "a{b]"']);
  });

  it('rejects patterns the engine rejects', () => {
    for (const bad of ['(', ')', '*a', 'a**', '[a', 'a{3,1}', '(?<n>a)\\k<m>']) {
      expect(() => parseRegex(bad, '')).withContext(bad).toThrow();
    }
  });

  it('numbers capture groups by their opening parenthesis', () => {
    const { groups } = parseRegex('((a)(b))', '');
    expect(groups.map(group => [group.index, group.start])).toEqual([[1, 0], [2, 1], [3, 4]]);
  });
});

describe('findRedos', () => {
  it('flags a repeat inside a repeat', () => {
    for (const pattern of ['(a+)+$', '(a*)*b', '(\\w+\\s?)*$', '(x+x+)+y', '^(([a-z])+.)+[A-Z]([a-z])+$', '((a+)+)+', '(.*a){20}x']) {
      expect(kinds(pattern)).withContext(pattern).toContain('nested');
    }
  });

  it('does not flag a repeat that needs a separator or a bounded count', () => {
    for (const pattern of ['(\\d+\\.)+\\d+', '(?:[a-z]+,)*[a-z]+', '(\\d{1,3}\\.){3}\\d{1,3}', '(ab)+', '(a+b)+', '^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$']) {
      expect(kinds(pattern)).withContext(pattern).not.toContain('nested');
    }
  });

  it('flags repeated alternatives that match the same text', () => {
    expect(kinds('(a|aa)+$')).toContain('alternation');
    expect(kinds('(\\d|\\d\\d)*x')).toContain('alternation');
    expect(kinds('(a|a)+')).toContain('alternation');
    expect(kinds('(ab|ac)+')).not.toContain('alternation');
    expect(kinds('(foo|foobar)+')).not.toContain('alternation');
  });

  it('flags neighbouring repeats over the same characters', () => {
    const found = risks('\\d+\\.?\\d+');
    expect(found.map(finding => [finding.kind, finding.degree])).toEqual([['polynomial', 2]]);
    expect(risks('.*.*=.*')[0].degree).toBe(2);
    expect(risks('^\\s*(.*?)\\s*$')[0].degree).toBe(3);
    expect(kinds('\\w+\\s\\w+')).toEqual([]);
    expect(kinds('[^,]*,[^,]*,[^,]*')).toEqual([]);
  });

  it('reports the part of the pattern that is at fault', () => {
    const [finding] = risks('^(a+)+$');
    expect(finding.source).toBe('(a+)+');
    expect([finding.start, finding.end]).toEqual([1, 6]);
    expect(finding.attackChar).toBe('a');
  });

  it('reports only the outer repeat of nested findings', () => {
    expect(risks('((a+)+)+').length).toBe(1);
  });

  it('actually backtracks on what it flags, and not on what it clears', () => {
    const time = (pattern: string, text: string): number => {
      const started = performance.now();
      new RegExp(pattern).test(text);
      return performance.now() - started;
    };
    expect(time('^(a+)+$', `${'a'.repeat(24)}!`)).toBeGreaterThan(20);
    expect(time('^(\\d+\\.)+\\d+$', `${'1'.repeat(24)}!`)).toBeLessThan(20);
  });
});

describe('presets', () => {
  const run = (id: string, text?: string) => {
    const preset = REGEX_PRESETS.find(item => item.id === id)!;
    const response = runRegex({ pattern: preset.pattern, flags: preset.flags, text: text ?? preset.sample, replacement: null });
    if (response.ok === false) {
      throw new Error(`${id}: ${response.kind}`);
    }
    return response.matches.map(match => match.text);
  };

  it('are valid, explainable and free of backtracking warnings', () => {
    for (const preset of REGEX_PRESETS) {
      const analysis = analyzeRegex(preset.pattern, preset.flags);
      expect(analysis).withContext(preset.id).not.toBeNull();
      expect(analysis!.findings).withContext(preset.id).toEqual([]);
      expect(analysis!.steps.length).withContext(preset.id).toBeGreaterThan(0);
    }
  });

  it('match their own sample as intended', () => {
    expect(run('uuid')).toEqual(['3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b11']);
    expect(run('isodate')).toEqual(['2024-05-01', '2025-02-28']);
    expect(run('isodatetime')).toEqual(['2024-05-01T09:30:00Z', '2024-05-01T11:45:12.250+05:30']);
    expect(run('semver')).toEqual(['1.2.3', '1.10.0-beta.2', '2.0.0-rc.1+build.5']);
    expect(run('ipv4')).toEqual(['192.168.0.1', '8.8.8.8']);
    expect(run('hex')).toEqual(['#fff', '#1A2b3C']);
  });

  it('match IPv6 in its short and full forms', () => {
    expect(run('ipv6', '::1 2001:db8::8a2e:370:7334 2001:0db8:85a3:0000:0000:8a2e:0370:7334 fe80:: ::')).toEqual([
      '::1',
      '2001:db8::8a2e:370:7334',
      '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
      'fe80::',
      '::',
    ]);
    expect(run('ipv6', '2001:db8:::1 12345::1 1:2:3')).toEqual([]);
  });

  it('give semantic versions their parts as named groups', () => {
    const preset = REGEX_PRESETS.find(item => item.id === 'semver')!;
    const response = runRegex({ pattern: preset.pattern, flags: 'g', text: '2.0.0-rc.1+build.5', replacement: null });
    expect(response.ok && response.matches[0].named).toEqual([
      { name: 'major', value: '2' },
      { name: 'minor', value: '0' },
      { name: 'patch', value: '0' },
      { name: 'prerelease', value: 'rc.1' },
      { name: 'build', value: 'build.5' },
    ]);
  });
});

describe('analyzeRegex', () => {
  it('returns nothing for an empty or invalid pattern', () => {
    expect(analyzeRegex('', 'g')).toBeNull();
    expect(analyzeRegex('(', 'g')).toBeNull();
  });

  it('colors capture groups, innermost first, and marks risky text', () => {
    const analysis = analyzeRegex('x((a)b)+', '')!;
    expect(analysis.groups.map(group => group.index)).toEqual([1, 2]);
    expect(analysis.segments.map(segment => [segment.text, segment.group, segment.risk])).toEqual([
      ['x', 0, false],
      ['(', 1, false],
      ['(a)', 2, false],
      ['b)', 1, false],
      ['+', 0, false],
    ]);
    const risky = analyzeRegex('(a+)+', '')!;
    expect(risky.segments.every(segment => segment.risk)).toBeTrue();
  });
});

describe('groupSegments', () => {
  it('cuts a match at the edges of its groups', () => {
    const response = runRegex({ pattern: '(?<k>\\w+)=((\\d)+)', flags: 'g', text: 'a x=12 b', replacement: null });
    expect(response.ok).toBeTrue();
    const matches = response.ok ? response.matches : [];
    expect(groupSegments('a x=12 b', matches).map(segment => [segment.text, segment.match, segment.group])).toEqual([
      ['a ', -1, 0],
      ['x', 0, 1],
      ['=', 0, 0],
      ['1', 0, 2],
      ['2', 0, 3],
      [' b', -1, 0],
    ]);
  });
});
