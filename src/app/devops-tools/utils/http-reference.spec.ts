import { HEADER_GROUPS, HTTP_HEADERS, searchHeaders, searchStatus, STATUS_CLASSES, STATUS_CODES, statusClass } from './http-reference';

describe('http reference data', () => {
  it('lists each status code once, in order, with all fields filled', () => {
    const codes = STATUS_CODES.map(item => item.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual([...codes].sort((a, b) => a - b));
    for (const item of STATUS_CODES) {
      expect(item.code).toBeGreaterThanOrEqual(100);
      expect(item.code).toBeLessThan(600);
      expect(item.name.length).toBeGreaterThan(1);
      expect(item.text.length).toBeGreaterThan(20);
      expect(item.spec.length).toBeGreaterThan(0);
    }
  });

  it('covers the codes people look up most', () => {
    const codes = STATUS_CODES.map(item => item.code);
    for (const code of [200, 201, 204, 301, 302, 304, 307, 308, 400, 401, 403, 404, 409, 422, 429, 500, 502, 503, 504]) {
      expect(codes).toContain(code);
    }
  });

  it('puts every code in one of the five classes', () => {
    const classes = STATUS_CLASSES.map(item => item.id);
    expect(STATUS_CODES.every(item => classes.includes(statusClass(item.code)))).toBeTrue();
    expect(statusClass(404)).toBe('4xx');
    expect(statusClass(101)).toBe('1xx');
  });

  it('lists each header once, all in a known group', () => {
    const names = HTTP_HEADERS.map(item => item.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    expect(HTTP_HEADERS.every(item => HEADER_GROUPS.includes(item.group))).toBeTrue();
    expect(HTTP_HEADERS.every(item => item.example.toLowerCase().startsWith(item.name.toLowerCase() + ':'))).toBeTrue();
    for (const group of HEADER_GROUPS) {
      expect(HTTP_HEADERS.some(item => item.group === group)).toBeTrue();
    }
  });
});

describe('searchStatus', () => {
  it('returns everything for an empty search', () => {
    expect(searchStatus('')).toEqual([...STATUS_CODES]);
    expect(searchStatus('   ').length).toBe(STATUS_CODES.length);
  });

  it('finds a code by number', () => {
    expect(searchStatus('404')[0].name).toBe('Not Found');
    expect(searchStatus('404').every(item => `${item.code} ${item.name} ${item.text}`.includes('404'))).toBeTrue();
  });

  it('finds by name or meaning, ignoring case, and needs every word', () => {
    expect(searchStatus('TEAPOT').map(item => item.code)).toEqual([418]);
    expect(searchStatus('rate limit').map(item => item.code)).toContain(429);
    expect(searchStatus('rate zzzz')).toEqual([]);
  });

  it('treats 4xx as a class', () => {
    const result = searchStatus('4xx');
    expect(result.length).toBeGreaterThan(20);
    expect(result.every(item => item.code >= 400 && item.code < 500)).toBeTrue();
    expect(searchStatus('4xx redirect')).toEqual([]);
    expect(searchStatus('5xx proxy').map(item => item.code)).toContain(502);
  });

  it('narrows by class', () => {
    expect(searchStatus('', '3xx').map(item => item.code)).toEqual([300, 301, 302, 303, 304, 305, 307, 308]);
    expect(searchStatus('timeout', '5xx').map(item => item.code)).toContain(504);
    expect(searchStatus('timeout', '5xx').every(item => item.code >= 500)).toBeTrue();
  });

  it('marks deprecated and nonstandard codes', () => {
    expect(STATUS_CODES.find(item => item.code === 305)?.note).toBe('Deprecated');
    expect(searchStatus('nonstandard').length).toBeGreaterThan(0);
    expect(STATUS_CODES.find(item => item.code === 499)?.note).toBe('Nonstandard');
  });
});

describe('searchHeaders', () => {
  it('finds a header by name, ignoring case', () => {
    expect(searchHeaders('cache-control')[0].name).toBe('Cache-Control');
    expect(searchHeaders('ETAG').map(item => item.name)).toContain('ETag');
  });

  it('matches words in the description and example', () => {
    expect(searchHeaders('preflight').map(item => item.name)).toContain('Access-Control-Max-Age');
    expect(searchHeaders('bearer').map(item => item.name)).toContain('Authorization');
    expect(searchHeaders('nonsense words here')).toEqual([]);
  });

  it('narrows by group', () => {
    const cors = searchHeaders('', 'CORS');
    expect(cors.length).toBeGreaterThan(5);
    expect(cors.every(item => item.group === 'CORS')).toBeTrue();
    expect(searchHeaders('origin', 'Security').map(item => item.name)).toContain('Cross-Origin-Opener-Policy');
    expect(searchHeaders('origin', 'Security').every(item => item.group === 'Security')).toBeTrue();
  });
});
