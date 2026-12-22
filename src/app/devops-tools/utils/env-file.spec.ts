import { addMissing, compareEnv, DEFAULT_ENV_OPTIONS, EnvFormatOptions, formatEnv, parseEnv } from './env-file';

const format = (text: string, options: Partial<EnvFormatOptions> = {}) => formatEnv(parseEnv(text), { ...DEFAULT_ENV_OPTIONS, ...options });
const messages = (text: string) => parseEnv(text).issues.map(issue => `${issue.line} ${issue.level}: ${issue.message}`);

describe('parseEnv', () => {
  it('reads plain, spaced, exported and empty entries', () => {
    const { entries } = parseEnv('A=1\nB = two\nexport C=3\nD=\n');
    expect(entries.map(entry => [entry.key, entry.value, entry.exported])).toEqual([['A', '1', false], ['B', 'two', false], ['C', '3', true], ['D', '', false]]);
  });

  it('reads quoted values and inline comments', () => {
    const { entries } = parseEnv('A="hello world" # note\nB=\'single # not a comment\'\nC=plain # comment\nD=a#b\n');
    expect(entries.map(entry => [entry.value, entry.quote, entry.comment])).toEqual([
      ['hello world', '"', '# note'],
      ['single # not a comment', '\'', ''],
      ['plain', '', '# comment'],
      ['a#b', '', ''],
    ]);
  });

  it('reads a double-quoted value that spans lines', () => {
    const { entries, issues } = parseEnv('KEY="line one\nline two"\nNEXT=1\n');
    expect(entries.map(entry => entry.key)).toEqual(['KEY', 'NEXT']);
    expect(entries[0].value).toBe('line one\nline two');
    expect(entries[1].line).toBe(3);
    expect(issues).toEqual([]);
  });

  it('keeps comments and blank lines and reads Windows line endings and a BOM', () => {
    const { lines } = parseEnv('\uFEFF# top\r\n\r\nA=1\r\n');
    expect(lines.map(line => line.kind)).toEqual(['comment', 'blank', 'entry', 'blank']);
  });

  it('reports lines that are not valid', () => {
    expect(messages('NOEQUALS')).toEqual(['1 error: Expected KEY=value, but this line has no "=".']);
    expect(messages('1BAD=x')).toEqual(['1 error: "1BAD" is not a valid name. Use letters, digits and underscores, and do not start with a digit.']);
    expect(messages('=x')).toEqual(['1 error: The name before "=" is empty.']);
    expect(messages('A="never closed\nB=2')).toEqual(['1 error: The " quote opened here is never closed.']);
  });

  it('warns without rejecting', () => {
    expect(messages('A =1')).toEqual(['1 warning: Remove the space before "=" in A.']);
    expect(messages('A=two words')).toEqual(['1 warning: A has spaces and no quotes. A shell would split it. Put the value in quotes.']);
    expect(messages('my-key=1')).toEqual(['1 warning: my-key contains "." or "-", which a shell cannot export.']);
    expect(messages('A="x" y')).toEqual(['1 warning: Text after the closing quote of A is ignored.']);
    expect(messages('A=1\nB=2\nA=3')).toEqual(['3 warning: A is already set on line 1. The last value is the one used.']);
  });
});

describe('formatEnv', () => {
  it('tidies spacing and ends with one newline', () => {
    expect(format('A = 1\n\n\n\nB=2   \n\n')).toBe('A=1\n\nB=2\n');
  });

  it('quotes a value with spaces and keeps quotes and comments as written', () => {
    expect(format('A=two words\nB=\'x\'\nC="y" # why\nD=')).toBe('A="two words"\nB=\'x\'\nC="y" # why\nD=\n');
    expect(format('A=1 # why', { keepComments: false })).toBe('A=1\n');
  });

  it('leaves escapes in quoted values alone', () => {
    expect(format('A="line\\nbreak and \\"quote\\""')).toBe('A="line\\nbreak and \\"quote\\""\n');
  });

  it('drops earlier duplicates unless asked to keep them', () => {
    expect(format('A=1\nB=2\nA=3')).toBe('B=2\nA=3\n');
    expect(format('A=1\nB=2\nA=3', { dedupe: false })).toBe('A=1\nB=2\nA=3\n');
  });

  it('strips export or keeps it', () => {
    expect(format('export A=1')).toBe('export A=1\n');
    expect(format('export A=1', { stripExport: true })).toBe('A=1\n');
  });

  it('removes comments on request', () => {
    expect(format('# head\nA=1\n# about B\nB=2', { keepComments: false })).toBe('A=1\nB=2\n');
  });

  it('keeps invalid lines as they were', () => {
    expect(format('A=1\nnonsense\nB=2')).toBe('A=1\nnonsense\nB=2\n');
  });

  it('returns an empty string for an empty file', () => {
    expect(format('')).toBe('');
    expect(format('\n\n')).toBe('');
  });

  it('writes a multi-line value back as it was', () => {
    expect(format('A="one\ntwo"\nB=1')).toBe('A="one\ntwo"\nB=1\n');
  });

  describe('sorted', () => {
    it('orders by name and puts DB_HOST next to DB_PORT', () => {
      expect(format('ZED=1\nDBA=2\nDB_PORT=3\nDB_HOST=4\nAPI=5', { sort: true })).toBe('API=5\nDB_HOST=4\nDB_PORT=3\nDBA=2\nZED=1\n');
    });

    it('moves the comment above an entry with it and keeps loose comments on top', () => {
      const text = '# general notes\n\n# the port\nPORT=1\n# the api\nAPI=2\n';
      expect(format(text, { sort: true })).toBe('# general notes\n\n# the api\nAPI=2\n# the port\nPORT=1\n');
    });

    it('puts a blank line between name prefixes when asked', () => {
      const text = 'DB_HOST=1\nAPI_KEY=2\nDB_PORT=3\nAPI_URL=4\nPORT=5';
      expect(format(text, { sort: true, groupPrefix: true })).toBe('API_KEY=2\nAPI_URL=4\n\nDB_HOST=1\nDB_PORT=3\n\nPORT=5\n');
      expect(format(text, { sort: true })).toBe('API_KEY=2\nAPI_URL=4\nDB_HOST=1\nDB_PORT=3\nPORT=5\n');
    });

    it('dedupes before sorting and moves invalid lines to the end', () => {
      expect(format('B=1\nA=1\nB=2\noops', { sort: true })).toBe('A=1\nB=2\n\noops\n');
    });

    it('is stable for names that repeat when duplicates are kept', () => {
      expect(format('B=1\nA=1\nB=2', { sort: true, dedupe: false })).toBe('A=1\nB=1\nB=2\n');
    });
  });
});

describe('compareEnv', () => {
  const example = 'API_URL=https://example.com\nAPI_KEY=\nDEBUG=false\n# comment\nSECRET=changeme\n';

  it('lists missing, extra and empty names', () => {
    const diff = compareEnv('API_URL=http://localhost\nAPI_KEY=\nLOCAL_ONLY=1\n', example);
    expect(diff.missing).toEqual(['DEBUG', 'SECRET']);
    expect(diff.extra).toEqual(['LOCAL_ONLY']);
    expect(diff.empty).toEqual(['API_KEY']);
    expect(diff.matching).toBe(2);
    expect(diff.envCount).toBe(3);
    expect(diff.exampleCount).toBe(4);
  });

  it('does not report names that match, whatever their value', () => {
    const diff = compareEnv('A=1\nB=2', 'A=other\nB=');
    expect(diff).toEqual({ missing: [], extra: [], empty: [], matching: 2, envCount: 2, exampleCount: 2 });
  });

  it('counts a repeated name once and uses its last value', () => {
    const diff = compareEnv('A=\nA=2', 'A=1');
    expect(diff.empty).toEqual([]);
    expect(diff.envCount).toBe(1);
  });

  it('treats an empty .env as missing everything', () => {
    expect(compareEnv('', example).missing).toEqual(['API_URL', 'API_KEY', 'DEBUG', 'SECRET']);
  });
});

describe('addMissing', () => {
  it('appends the missing names with the example values', () => {
    const result = addMissing('API_URL=http://localhost\nAPI_KEY=abc', 'API_URL=x\nAPI_KEY=\nDEBUG=false\nNAME="two words"\n');
    expect(result).toBe('API_URL=http://localhost\nAPI_KEY=abc\n\n# Added from .env.example\nDEBUG=false\nNAME="two words"\n');
  });

  it('leaves the file alone when nothing is missing', () => {
    expect(addMissing('A=1\n\n\n', 'A=1')).toBe('A=1\n');
    expect(addMissing('', '')).toBe('');
  });

  it('works from an empty .env', () => {
    expect(addMissing('', 'A=1')).toBe('# Added from .env.example\nA=1\n');
  });
});
