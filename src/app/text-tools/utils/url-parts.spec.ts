import { formatUrlParts, parseUrl } from './url-parts';

describe('parseUrl', () => {
  it('splits a full URL', () => {
    const parts = parseUrl('https://user:p%40ss@example.com:8080/a/b%20c?x=1&y=a%20b&x=2#top');
    expect(parts.scheme).toBe('https');
    expect(parts.username).toBe('user');
    expect(parts.password).toBe('p@ss');
    expect(parts.host).toBe('example.com');
    expect(parts.port).toBe('8080');
    expect(parts.path).toBe('/a/b%20c');
    expect(parts.query).toBe('x=1&y=a%20b&x=2');
    expect(parts.fragment).toBe('top');
    expect(parts.origin).toBe('https://example.com:8080');
    expect(parts.params).toEqual([['x', '1'], ['y', 'a b'], ['x', '2']]);
  });

  it('reads text with no scheme as https', () => {
    expect(parseUrl('example.com/a?b=1').host).toBe('example.com');
    expect(parseUrl('//cdn.example.com/x').host).toBe('cdn.example.com');
    expect(parseUrl('localhost:3000/api').host).toBe('localhost');
    expect(parseUrl('localhost:3000/api').port).toBe('3000');
  });

  it('keeps other schemes', () => {
    expect(parseUrl('ftp://files.example.com/pub').scheme).toBe('ftp');
  });

  it('throws on text that is not a URL', () => {
    expect(() => parseUrl('http://')).toThrow();
    expect(() => parseUrl('')).toThrow();
  });
});

describe('formatUrlParts', () => {
  it('lists the parts and the decoded parameters', () => {
    expect(formatUrlParts(parseUrl('https://example.com:8443/a%20b?id=7&name=Ada%20L#x'))).toBe(
      [
        'Scheme:         https',
        'Host:           example.com',
        'Port:           8443',
        'Path:           /a%20b',
        'Path (decoded): /a b',
        'Query:          id=7&name=Ada%20L',
        'Fragment:       x',
        'Origin:         https://example.com:8443',
        '',
        'Parameters (2):',
        '  id   = 7',
        '  name = Ada L',
      ].join('\n')
    );
  });

  it('leaves out parts the URL does not have', () => {
    expect(formatUrlParts(parseUrl('https://example.com'))).toBe(['Scheme: https', 'Host:   example.com', 'Path:   /', 'Origin: https://example.com'].join('\n'));
  });
});
