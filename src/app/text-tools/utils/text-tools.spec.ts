import {
  base64Decode,
  base64Encode,
  DEFAULT_LINES,
  DEFAULT_SEPARATOR,
  formatJson,
  minifyJson,
  separate,
  sha256Hex,
  splitRecords,
  transformLines,
  urlDecode,
  urlEncode,
  uuids,
  uuidV7,
  uuidV8,
} from './text-tools';

describe('separator', () => {
  const base = { ...DEFAULT_SEPARATOR, tidy: false };

  it('indents JSON with four spaces or a tab when asked', () => {
    expect(formatJson('{"a":1}', 4)).toBe('{\n    "a": 1\n}');
    expect(formatJson('{"a":1}', '\t')).toBe('{\n\t"a": 1\n}');
  });

  it('splits on the chosen explode mode and drops empty records', () => {
    expect(splitRecords('a, b,,c', 'commas')).toEqual(['a', 'b', 'c']);
    expect(splitRecords('a  b\tc', 'spaces')).toEqual(['a', 'b', 'c']);
    expect(splitRecords('a;b; c', 'semicolons')).toEqual(['a', 'b', 'c']);
    expect(splitRecords('a\n\n b \r\nc', 'newlines')).toEqual(['a', 'b', 'c']);
  });

  it('removes duplicates and keeps the first occurrence', () => {
    expect(separate('a\nb\na', { ...base, unique: true })).toBe('a,b');
    expect(separate('a\nb\na', { ...base, unique: false })).toBe('a,b,a');
  });

  it('wraps each record in quotes and tags', () => {
    expect(separate('a\nb', { ...base, quotes: 'double' })).toBe('"a","b"');
    expect(separate('a\nb', { ...base, quotes: 'single' })).toBe("'a','b'");
    expect(separate('a', { ...base, openTag: '<b>', closeTag: '</b>' })).toBe('<b>a</b>');
  });

  it('uses the custom delimiter between records', () => {
    expect(separate('a\nb\nc', { ...base, delimiter: ' | ' })).toBe('a | b | c');
  });

  it('starts a new line after each interval and wraps each group', () => {
    const out = separate('1\n2\n3\n4\n5', { ...base, interval: 2, intervalOpen: '[', intervalClose: ']' });
    expect(out).toBe('[1,2]\n[3,4]\n[5]');
  });

  it('removes line breaks when tidy is on', () => {
    const out = separate('1\n2\n3\n4', { ...base, tidy: true, interval: 2 });
    expect(out).not.toContain('\n');
    expect(out).toBe('1,23,4');
  });

  it('matches the defaults from the reference tool', () => {
    expect(separate('x\ny\nx', DEFAULT_SEPARATOR)).toBe('x,y');
  });
});

describe('encoders', () => {
  it('round-trips UTF-8 text through base64', () => {
    const text = 'Hello, 世界 🚀';
    expect(base64Decode(base64Encode(text))).toBe(text);
    expect(base64Encode('hi')).toBe('aGk=');
  });

  it('accepts both the standard and the URL-safe base64 alphabet', () => {
    // ">>>" is the bytes 3E 3E 3E. Standard base64 uses "+" for the last symbol, URL-safe uses "-".
    expect(base64Decode('Pj4+')).toBe('>>>');
    expect(base64Decode('Pj4-')).toBe('>>>');
  });

  it('rejects base64 that is not valid', () => {
    expect(() => base64Decode('@@@')).toThrow();
  });

  it('encodes and decodes URL components', () => {
    expect(urlEncode('a b&c')).toBe('a%20b%26c');
    expect(urlDecode('a%20b%26c')).toBe('a b&c');
    expect(() => urlDecode('%E0%A4%A')).toThrow();
  });
});

describe('JSON', () => {
  it('pretty prints and minifies', () => {
    expect(formatJson('{"a":1,"b":[2]}')).toBe('{\n  "a": 1,\n  "b": [\n    2\n  ]\n}');
    expect(minifyJson('{\n "a": 1 }')).toBe('{"a":1}');
  });

  it('throws for invalid JSON', () => {
    expect(() => formatJson('{a:1}')).toThrow();
  });
});

describe('lines', () => {
  it('trims, removes blanks, dedupes and sorts in that order', () => {
    const text = '  b \n\na\nb\n c ';
    expect(transformLines(text, { ...DEFAULT_LINES, unique: true, sort: 'asc' })).toBe('a\nb\nc');
    expect(transformLines(text, { ...DEFAULT_LINES, sort: 'desc' })).toBe('c\nb\nb\na');
  });

  it('keeps blank lines when asked', () => {
    expect(transformLines('a\n\nb', { trim: false, removeEmpty: false, unique: false, sort: 'none' })).toBe('a\n\nb');
  });
});

describe('uuid and hash', () => {
  it('generates the requested count of UUIDs, clamped to 1..100', () => {
    expect(uuids(3).split('\n').length).toBe(3);
    expect(uuids(0).split('\n').length).toBe(1);
    expect(uuids(500).split('\n').length).toBe(100);
  });

  it('generates version 7 ids that start with the millisecond timestamp', () => {
    const id = uuidV7(1700000000000);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(parseInt(id.replace(/-/g, '').slice(0, 12), 16)).toBe(1700000000000);
  });

  it('generates version 8 ids with the variant bits set', () => {
    const id = uuidV8();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('selects the version for the batch', () => {
    expect(uuids(2, 'v7').split('\n').every(id => id[14] === '7')).toBeTrue();
    expect(uuids(2, 'v8').split('\n').every(id => id[14] === '8')).toBeTrue();
  });

  it('hashes with SHA-256', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
