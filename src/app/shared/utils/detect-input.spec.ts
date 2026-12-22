import locale from '../../../assets/i18n/locale-en.json';
import { DETECTED_KINDS, detectInput, MAX_DETECT_LENGTH } from './detect-input';
import { toolRef } from './tool-nav';

const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

const paths = (text: string) => detectInput(text).map(item => item.path);
const first = (text: string) => detectInput(text)[0];

describe('detectInput', () => {
  describe('JWT', () => {
    it('recognises a token and sends it to the JWT decoder', () => {
      expect(first(JWT)).toEqual(jasmine.objectContaining({ kind: 'jwt', path: '/text/jwt', confidence: 'high', labelKey: 'TEXT.TOOL.jwt' }));
      expect(first(JWT).text).toBeUndefined();
    });

    it('strips a Bearer prefix and an Authorization header name from what is handed over', () => {
      expect(first(`Bearer ${JWT}`).text).toBe(JWT);
      expect(first(`Authorization: Bearer ${JWT}`).text).toBe(JWT);
      expect(first(`  ${JWT}\n`).kind).toBe('jwt');
    });

    it('needs a header that reads as JSON with alg or typ', () => {
      expect(paths('abcd.efgh.ijkl')).toEqual([]);
      expect(paths('eyJmb28iOiJiYXIifQ.eyJmb28iOiJiYXIifQ.sig_nature')).toEqual([]);
      expect(paths('one.two.three')).toEqual([]);
    });
  });

  describe('JSON', () => {
    it('sends objects and arrays to the formatter', () => {
      expect(first('{"a":1,"b":[1,2]}')).toEqual(jasmine.objectContaining({ kind: 'json', path: '/json/format', confidence: 'high' }));
      expect(paths('[1, 2, 3]')).toEqual(['/json/format']);
      expect(paths('{\n  "name": "Ada"\n}')).toEqual(['/json/format']);
    });

    it('also offers the OpenAPI check for a spec', () => {
      expect(paths('{"openapi":"3.0.0","info":{"title":"x"}}')).toEqual(['/json/format', '/json/openapi']);
      expect(paths('{"swagger":"2.0"}')).toEqual(['/json/format', '/json/openapi']);
      expect(paths('{"openapi":3}')).toEqual(['/json/format']);
    });

    it('treats almost-JSON as a likely match, and leaves other text alone', () => {
      expect(first('{"a": 1,}')).toEqual(jasmine.objectContaining({ kind: 'json', confidence: 'medium' }));
      expect(paths('{name}')).toEqual([]);
      expect(paths('"just a string"')).toEqual([]);
      expect(paths('12345')).toEqual([]);
    });
  });

  describe('Base64', () => {
    it('is a strong match when it decodes to JSON, and opens the decoder', () => {
      const encoded = btoa(JSON.stringify({ name: 'Ada', id: 1 }));
      expect(first(encoded)).toEqual(jasmine.objectContaining({ kind: 'base64', path: '/text/base64', confidence: 'high', direction: 'decode' }));
    });

    it('is a likely match when it decodes to readable text', () => {
      expect(first('SGVsbG8sIHdvcmxkISBIb3cgYXJlIHlvdT8=')).toEqual(jasmine.objectContaining({ kind: 'base64', confidence: 'medium' }));
    });

    it('ignores hex, digits, short strings and anything that decodes to binary', () => {
      expect(paths('deadbeefdeadbeefdeadbeefdeadbeef')).toEqual([]);
      expect(paths('1234567890123456')).toEqual([]);
      expect(paths('SGVsbG8=')).toEqual([]);
      expect(paths('//////////////////////')).toEqual([]);
    });
  });

  describe('URLs', () => {
    it('sends a web address to the URL parser', () => {
      expect(first('https://example.com/a?b=1#c')).toEqual(jasmine.objectContaining({ kind: 'url', path: '/text/urlparts', confidence: 'high' }));
      expect(paths('ftp://files.example.com/x')).toEqual(['/text/urlparts']);
      expect(paths('https://example.com/a b')).toEqual([]);
    });

    it('opens the URL decoder for percent-encoded text', () => {
      expect(first('hello%20world%21')).toEqual(jasmine.objectContaining({ kind: 'urlencoded', path: '/text/url', direction: 'decode', confidence: 'medium' }));
      expect(paths('a%20b')).toEqual([]);
      expect(first('https://example.com/a%20b%20c').kind).toBe('url');
    });
  });

  describe('commands', () => {
    it('finds cURL and docker run, with or without a prompt or sudo', () => {
      expect(first('curl -X POST https://example.com')).toEqual(jasmine.objectContaining({ kind: 'curl', path: '/text/curl' }));
      expect(first('$ curl https://example.com').kind).toBe('curl');
      expect(first('docker run -p 80:80 nginx')).toEqual(jasmine.objectContaining({ kind: 'docker', path: '/devops/docker', confidence: 'high' }));
      expect(first('sudo docker container run nginx').kind).toBe('docker');
      expect(paths('docker ps -a')).toEqual([]);
      expect(paths('curling is a sport')).toEqual([]);
    });
  });

  describe('time', () => {
    it('recognises Unix seconds and milliseconds in a plausible range', () => {
      expect(first('1700000000')).toEqual(jasmine.objectContaining({ kind: 'timestamp', path: '/text/time', confidence: 'medium' }));
      expect(paths('1700000000000')).toEqual(['/text/time']);
      expect(paths('12345')).toEqual([]);
      expect(paths('9999999999')).toEqual([]);
      expect(paths('1700000000123')).toEqual(['/text/time']);
    });

    it('recognises ISO dates and date-times', () => {
      expect(first('2024-05-01T10:00:00Z').kind).toBe('isotime');
      expect(paths('2024-05-01')).toEqual(['/text/time']);
      expect(paths('2024-05-01 10:30:15.250+02:00')).toEqual(['/text/time']);
      expect(paths('2024-13-45')).toEqual([]);
    });
  });

  describe('cron', () => {
    it('recognises expressions and macros that parse', () => {
      expect(first('*/5 * * * *')).toEqual(jasmine.objectContaining({ kind: 'cron', path: '/text/cron', confidence: 'medium' }));
      expect(paths('@daily')).toEqual(['/text/cron']);
      expect(paths('0 9 * * mon-fri')).toEqual(['/text/cron']);
    });

    it('does not take numbers or sentences for cron', () => {
      expect(paths('1 2 3 4 5')).toEqual([]);
      expect(paths('hello * world now yes')).toEqual([]);
      expect(paths('@nothing')).toEqual([]);
    });
  });

  describe('SQL', () => {
    it('recognises statements', () => {
      expect(first('SELECT id, name FROM users WHERE id = 1')).toEqual(jasmine.objectContaining({ kind: 'sql', path: '/text/sql', confidence: 'medium' }));
      expect(paths('insert into users (a) values (1)')).toEqual(['/text/sql']);
      expect(paths('UPDATE users SET a = 1')).toEqual(['/text/sql']);
      expect(paths('delete from users')).toEqual(['/text/sql']);
      expect(paths('select\n  a\nfrom\n  b')).toEqual(['/text/sql']);
    });

    it('does not take plain sentences for SQL', () => {
      expect(paths('Select all the items')).toEqual([]);
      expect(paths('please select from the menu')).toEqual([]);
    });
  });

  describe('colors', () => {
    it('opens the color inspector with the color in the address', () => {
      const found = first('#ff8800');
      expect(found).toEqual(jasmine.objectContaining({ kind: 'color', path: '/colors/inspector', confidence: 'high', labelKey: 'SEARCH.DEST.INSPECTOR' }));
      expect(found.queryParams?.['c']).toMatch(/^#ff8800$/i);
      expect(first('rgb(255, 136, 0)').kind).toBe('color');
      expect(first('hsl(30, 100%, 50%)').kind).toBe('color');
    });

    it('needs a # or a color function, so words and bare hex are left alone', () => {
      expect(paths('ff8800')).toEqual([]);
      expect(paths('bad')).toEqual([]);
      expect(paths('#zzz')).toEqual([]);
    });
  });

  describe('numbers and permissions', () => {
    it('recognises prefixed numbers', () => {
      expect(first('0xFF')).toEqual(jasmine.objectContaining({ kind: 'number', path: '/text/numbers' }));
      expect(paths('0b1010')).toEqual(['/text/numbers']);
      expect(paths('-0x1F')).toEqual(['/text/numbers']);
      expect(paths('255')).toEqual([]);
    });

    it('recognises ls -l permission strings', () => {
      expect(first('rwxr-xr-x')).toEqual(jasmine.objectContaining({ kind: 'chmod', path: '/text/chmod' }));
      expect(paths('-rw-r--r--')).toEqual(['/text/chmod']);
      expect(paths('drwxr-xr-x')).toEqual(['/text/chmod']);
      expect(paths('rwxrwxrw')).toEqual([]);
      expect(paths('hello')).toEqual([]);
    });
  });

  describe('.env files', () => {
    it('needs several assignments', () => {
      expect(first('A=1\nB=2')).toEqual(jasmine.objectContaining({ kind: 'env', path: '/devops/env', confidence: 'medium' }));
      expect(paths('# db\nexport DB_HOST=x\nDB_PORT=5432\n')).toEqual(['/devops/env']);
      expect(paths('A=1')).toEqual([]);
      expect(paths('x = 1\ny = 2\nthen some prose')).toEqual([]);
    });
  });

  describe('networks', () => {
    it('recognises CIDR blocks and masks as strong matches, and bare addresses as likely ones', () => {
      expect(first('192.168.0.0/24')).toEqual(jasmine.objectContaining({ kind: 'cidr', path: '/devops/cidr', confidence: 'high' }));
      expect(first('10.0.0.0 255.0.0.0').kind).toBe('cidr');
      expect(first('2001:db8::/32').kind).toBe('cidr');
      expect(first('10.0.0.1')).toEqual(jasmine.objectContaining({ kind: 'ip', confidence: 'medium' }));
      expect(first('::1').kind).toBe('ip');
    });

    it('rejects what is not an address', () => {
      expect(paths('999.1.1.1')).toEqual([]);
      expect(paths('1.2.3')).toEqual([]);
      expect(paths('a/b')).toEqual([]);
      expect(paths('12:30')).toEqual([]);
      expect(paths('10.0.0.0/33')).toEqual([]);
    });
  });

  describe('SVG', () => {
    it('recognises markup, with or without an XML prolog', () => {
      expect(first('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0"/></svg>')).toEqual(jasmine.objectContaining({ kind: 'svg', path: '/frontend/svg', confidence: 'high' }));
      expect(paths('<?xml version="1.0"?>\n<svg></svg>')).toEqual(['/frontend/svg']);
      expect(paths('<div>hello</div>')).toEqual([]);
    });
  });

  describe('wording', () => {
    const kinds = locale.DETECT.KIND as Record<string, string>;

    it('has text for every kind, and for nothing else', () => {
      expect(Object.keys(kinds).sort()).toEqual([...DETECTED_KINDS].sort());
      expect(Object.values(kinds).every(text => text.length > 1)).toBeTrue();
    });

    it('names every tool a detection can point at', () => {
      const tools = locale.TEXT.TOOL as Record<string, string>;
      const samples = [JWT, '{"openapi":"3.0.0"}', 'https://x.test', 'curl x.test', 'docker run x', '1700000000', '*/5 * * * *', 'select a from b', '0xff', 'rwxr-xr-x', 'A=1\nB=2', '10.0.0.0/8', '<svg></svg>', 'hello%20world%21', btoa('{"a":1,"b":2}')];
      for (const sample of samples) {
        for (const item of detectInput(sample)) {
          const key = item.labelKey.replace(/^TEXT\.TOOL\./, '');
          expect(item.labelKey.startsWith('TEXT.TOOL.') ? tools[key] : item.labelKey === 'SEARCH.DEST.INSPECTOR' ? 'ok' : undefined).withContext(item.labelKey).toBeTruthy();
        }
      }
    });
  });

  describe('general', () => {
    it('returns nothing for empty, blank or very long text', () => {
      expect(detectInput('')).toEqual([]);
      expect(detectInput('  \n ')).toEqual([]);
      expect(detectInput(`{"a":"${'x'.repeat(MAX_DETECT_LENGTH)}"}`)).toEqual([]);
    });

    it('returns nothing for ordinary text', () => {
      for (const text of ['hello world', 'Meeting at 3pm tomorrow', 'lorem ipsum dolor sit amet', 'user@example.com', '/usr/local/bin']) {
        expect(detectInput(text)).toEqual([]);
      }
    });

    it('returns at most three tools, strong matches first, each tool once', () => {
      const result = detectInput('{"openapi":"3.0.0"}');
      expect(result.length).toBeLessThanOrEqual(3);
      expect(new Set(result.map(item => item.path)).size).toBe(result.length);
      expect(result.map(item => item.confidence)).toEqual([...result.map(item => item.confidence)].sort((a, b) => (a === b ? 0 : a === 'high' ? -1 : 1)));
    });

    it('only ever points at a tool page, or at the color inspector', () => {
      const samples = [JWT, '{"a":1}', 'https://x.test', 'curl x.test', 'docker run x', '1700000000', '*/5 * * * *', 'select a from b', '0xff', 'rwxr-xr-x', 'A=1\nB=2', '10.0.0.0/8', '<svg></svg>', 'hello%20world%21', '#fff'];
      for (const sample of samples) {
        for (const item of detectInput(sample)) {
          expect(item.path === '/colors/inspector' || toolRef(item.path) !== null).withContext(`${sample} -> ${item.path}`).toBeTrue();
        }
      }
    });
  });
});
