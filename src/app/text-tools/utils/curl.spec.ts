import { curlToCode, parseCurl, shellSplit } from './curl';

describe('shellSplit', () => {
  it('splits on spaces and keeps quoted text together', () => {
    expect(shellSplit(`curl -H 'A: b c' "d e"  f`)).toEqual(['curl', '-H', 'A: b c', 'd e', 'f']);
  });

  it('joins adjacent pieces and honors escapes', () => {
    expect(shellSplit(`a"b c"'d e'\\ f`)).toEqual(['ab cd e f']);
    expect(shellSplit(`"say \\"hi\\" \\$HOME"`)).toEqual(['say "hi" $HOME']);
  });

  it('removes a backslash at the end of a line', () => {
    expect(shellSplit('curl \\\n  -X POST \\\n  url')).toEqual(['curl', '-X', 'POST', 'url']);
  });

  it('reads $\'...\' strings with escapes, as browsers write them', () => {
    expect(shellSplit(`$'{"a":"x\\ny"}' $'it\\'s' $'\\u00e9'`)).toEqual(['{"a":"x\ny"}', "it's", 'é']);
  });

  it('keeps an empty quoted word', () => {
    expect(shellSplit(`a '' b`)).toEqual(['a', '', 'b']);
  });
});

describe('parseCurl', () => {
  it('reads a plain GET', () => {
    const request = parseCurl('curl https://example.com/a?b=1');
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://example.com/a?b=1');
    expect(request.headers).toEqual([]);
    expect(request.body).toBeNull();
  });

  it('adds http:// to a URL with no scheme', () => {
    expect(parseCurl('curl example.com').url).toBe('http://example.com');
  });

  it('reads the method, headers and body, and sends form data by default', () => {
    const request = parseCurl(`curl -X PUT https://x.io -H 'Accept: text/plain' -d 'a=1' -d 'b=2'`);
    expect(request.method).toBe('PUT');
    expect(request.headers).toEqual([['Accept', 'text/plain'], ['Content-Type', 'application/x-www-form-urlencoded']]);
    expect(request.body).toBe('a=1&b=2');
  });

  it('chooses POST when there is a body and no method', () => {
    expect(parseCurl(`curl -d x https://x.io`).method).toBe('POST');
    expect(parseCurl(`curl -I https://x.io`).method).toBe('HEAD');
  });

  it('reads attached and combined short options', () => {
    const request = parseCurl(`curl -sSL -XPOST -H"A: b" https://x.io`);
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual([['A', 'b']]);
  });

  it('reads long options with = or a separate value', () => {
    const request = parseCurl(`curl --request=DELETE --header 'X-Id: 7' --url https://x.io/1`);
    expect(request.method).toBe('DELETE');
    expect(request.url).toBe('https://x.io/1');
    expect(request.headers).toEqual([['X-Id', '7']]);
  });

  it('turns --json into a JSON body and headers', () => {
    const request = parseCurl(`curl --json '{"a":1}' https://x.io`);
    expect(request.body).toBe('{"a":1}');
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual([['Content-Type', 'application/json'], ['Accept', 'application/json']]);
  });

  it('moves data into the query string with -G', () => {
    const request = parseCurl(`curl -G -d 'q=1' https://x.io/s`);
    expect(request.url).toBe('https://x.io/s?q=1');
    expect(request.method).toBe('GET');
    expect(request.body).toBeNull();
  });

  it('URL-encodes --data-urlencode values', () => {
    expect(parseCurl(`curl --data-urlencode 'q=a b&c' https://x.io`).body).toBe('q=a%20b%26c');
  });

  it('reads basic auth, cookies, user agent and bearer tokens', () => {
    const request = parseCurl(`curl -u ada:secret -b 'a=1' -A tester --oauth2-bearer tok https://x.io`);
    expect(request.auth).toEqual({ user: 'ada', password: 'secret' });
    expect(request.headers).toEqual([['Cookie', 'a=1'], ['User-Agent', 'tester'], ['Authorization', 'Bearer tok']]);
  });

  it('reads form fields', () => {
    const request = parseCurl(`curl -F name=Ada -F file=@a.png https://x.io`);
    expect(request.form).toEqual([['name', 'Ada'], ['file', '@a.png']]);
    expect(request.method).toBe('POST');
  });

  it('warns about what it cannot carry over', () => {
    const request = parseCurl(`curl -k -d @body.json -x http://proxy https://x.io`);
    expect(request.warnings.length).toBe(3);
    expect(request.body).toBeNull();
  });

  it('throws when there is no URL', () => {
    expect(() => parseCurl('curl -X POST')).toThrowError('No URL found in the command.');
  });
});

describe('curlToCode', () => {
  const post = `curl -X POST https://api.example.com/users -H 'Content-Type: application/json' -H 'X-Key: abc' -d '{"name":"Ada","tags":["a"],"ok":true,"n":null}'`;

  it('writes fetch for a JSON POST', () => {
    expect(curlToCode(post, 'fetch')).toBe(
      [
        "const response = await fetch('https://api.example.com/users', {",
        "  method: 'POST',",
        '  headers: {',
        "    'Content-Type': 'application/json',",
        "    'X-Key': 'abc',",
        '  },',
        '  body: JSON.stringify({',
        '    "name": "Ada",',
        '    "tags": [',
        '      "a"',
        '    ],',
        '    "ok": true,',
        '    "n": null',
        '  }),',
        '});',
        'const data = await response.text();',
        'console.log(data);',
      ].join('\n')
    );
  });

  it('writes a bare fetch for a plain GET, and basic auth with btoa', () => {
    expect(curlToCode('curl https://x.io', 'fetch')).toBe("const response = await fetch('https://x.io');\nconst data = await response.text();\nconsole.log(data);");
    expect(curlToCode('curl -u a:b https://x.io', 'fetch')).toContain("'Authorization': 'Basic ' + btoa('a:b'),");
  });

  it('writes fetch with FormData for -F', () => {
    const code = curlToCode('curl -F name=Ada -F file=@a.png https://x.io', 'fetch');
    expect(code).toContain('const form = new FormData();');
    expect(code).toContain("form.append('name', 'Ada');");
    expect(code).toContain('fileInput.files[0]');
    expect(code).toContain('body: form,');
    expect(code).not.toContain('Content-Type');
  });

  it('writes axios with an object body and auth', () => {
    const code = curlToCode(`${post} -u ada:pw`, 'axios');
    expect(code.startsWith("import axios from 'axios';")).toBeTrue();
    expect(code).toContain("method: 'post',");
    expect(code).toContain("auth: { username: 'ada', password: 'pw' },");
    expect(code).toContain('data: {\n    "name": "Ada",');
  });

  it('writes Python requests with json= and Python literals', () => {
    const code = curlToCode(post, 'python');
    expect(code).toContain('response = requests.post(');
    expect(code).toContain("    'https://api.example.com/users',");
    expect(code).toContain("'X-Key': 'abc',");
    expect(code).toContain("        'ok': True,");
    expect(code).toContain("        'n': None,");
    expect(code.endsWith('print(response.text)')).toBeTrue();
  });

  it('writes Python data= for a non-JSON body and files= for a form', () => {
    expect(curlToCode(`curl -d 'a=1&b=2' https://x.io`, 'python')).toContain("data='a=1&b=2',");
    const form = curlToCode('curl -F name=Ada -F file=@a.png https://x.io', 'python');
    expect(form).toContain("'name': (None, 'Ada'),");
    expect(form).toContain("'file': open('a.png', 'rb'),");
  });

  it('writes Go with the body, headers and basic auth', () => {
    const code = curlToCode(`curl -u a:b -H 'X: y' -d 'raw' https://x.io`, 'go');
    expect(code).toContain('"strings"');
    expect(code).toContain('body := strings.NewReader(`raw`)');
    expect(code).toContain('http.NewRequest("POST", "https://x.io", body)');
    expect(code).toContain('req.Header.Set("X", "y")');
    expect(code).toContain('req.SetBasicAuth("a", "b")');
    expect(curlToCode('curl https://x.io', 'go')).not.toContain('"strings"');
  });

  it('starts with comment lines for warnings', () => {
    expect(curlToCode('curl -k https://x.io', 'fetch').startsWith('// The command skips TLS')).toBeTrue();
    expect(curlToCode('curl -k https://x.io', 'python').startsWith('# The command skips TLS')).toBeTrue();
  });

  it('reads a command copied from a browser', () => {
    const copied = `curl 'https://x.io/api' \\\n  -H 'accept: */*' \\\n  -H 'content-type: application/json' \\\n  --data-raw $'{"q":"caf\\u00e9"}'`;
    const code = curlToCode(copied, 'fetch');
    expect(code).toContain('"q": "café"');
    expect(code).toContain("method: 'POST'");
  });
});
