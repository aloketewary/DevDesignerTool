export type CurlTarget = 'fetch' | 'axios' | 'python' | 'go';

export const CURL_TARGETS: readonly { readonly id: CurlTarget; readonly label: string }[] = [
  { id: 'fetch', label: 'JavaScript (fetch)' },
  { id: 'axios', label: 'JavaScript (axios)' },
  { id: 'python', label: 'Python (requests)' },
  { id: 'go', label: 'Go (net/http)' },
];

export interface CurlRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: readonly (readonly [string, string])[];
  /** The request body as text. Null when there is none or the request is a multipart form. */
  readonly body: string | null;
  /** Form fields from `-F`. A value that starts with `@` is a file to upload. */
  readonly form: readonly (readonly [string, string])[] | null;
  readonly auth: { readonly user: string; readonly password: string } | null;
  /** Things in the command that the generated code does not carry over. */
  readonly warnings: readonly string[];
}

// ---------------------------------------------------------------------------------------------------------
// Reading the command
// ---------------------------------------------------------------------------------------------------------

/** Escapes of a `$'...'` string, which browsers use when they copy a request as cURL. */
function ansiEscape(text: string, i: number): [string, number] {
  const next = text[i + 1];
  switch (next) {
    case 'n':
      return ['\n', 2];
    case 't':
      return ['\t', 2];
    case 'r':
      return ['\r', 2];
    case 'b':
      return ['\b', 2];
    case 'f':
      return ['\f', 2];
    case 'v':
      return ['\v', 2];
    case 'a':
      return ['\x07', 2];
    case 'e':
      return ['\x1b', 2];
    case 'x': {
      const hex = /^[0-9a-fA-F]{1,2}/.exec(text.slice(i + 2));
      return hex ? [String.fromCharCode(parseInt(hex[0], 16)), 2 + hex[0].length] : ['\\x', 2];
    }
    case 'u': {
      const hex = /^[0-9a-fA-F]{1,4}/.exec(text.slice(i + 2));
      return hex ? [String.fromCharCode(parseInt(hex[0], 16)), 2 + hex[0].length] : ['\\u', 2];
    }
    case 'U': {
      const hex = /^[0-9a-fA-F]{1,8}/.exec(text.slice(i + 2));
      return hex ? [String.fromCodePoint(parseInt(hex[0], 16)), 2 + hex[0].length] : ['\\U', 2];
    }
    default: {
      const octal = /^[0-7]{1,3}/.exec(text.slice(i + 1));
      if (octal) {
        return [String.fromCharCode(parseInt(octal[0], 8)), 1 + octal[0].length];
      }
      return next === undefined ? ['\\', 1] : [next, 2];
    }
  }
}

/** Splits a command line into words the way a POSIX shell does, without expanding anything. */
export function shellSplit(command: string): string[] {
  const words: string[] = [];
  let current = '';
  let started = false;
  let i = 0;
  const finish = (): void => {
    if (started) {
      words.push(current);
    }
    current = '';
    started = false;
  };
  while (i < command.length) {
    const char = command[i];
    if (char === '\\' && command[i + 1] === '\n') {
      i += 2;
    } else if (char === '\\' && command[i + 1] === '\r' && command[i + 2] === '\n') {
      i += 3;
    } else if (/\s/.test(char)) {
      finish();
      i++;
    } else if (char === '\\') {
      current += command[i + 1] ?? '';
      started = true;
      i += 2;
    } else if (char === "'") {
      const end = command.indexOf("'", i + 1);
      const stop = end === -1 ? command.length : end;
      current += command.slice(i + 1, stop);
      started = true;
      i = stop + 1;
    } else if (char === '$' && command[i + 1] === "'") {
      i += 2;
      started = true;
      while (i < command.length && command[i] !== "'") {
        if (command[i] === '\\') {
          const [text, used] = ansiEscape(command, i);
          current += text;
          i += used;
        } else {
          current += command[i++];
        }
      }
      i++;
    } else if (char === '"') {
      i++;
      started = true;
      while (i < command.length && command[i] !== '"') {
        if (command[i] === '\\' && '"\\$`'.includes(command[i + 1] ?? '')) {
          current += command[i + 1];
          i += 2;
        } else if (command[i] === '\\' && command[i + 1] === '\n') {
          i += 2;
        } else {
          current += command[i++];
        }
      }
      i++;
    } else {
      current += char;
      started = true;
      i++;
    }
  }
  finish();
  return words;
}

/** Short options that take a value. The rest are flags and may be written together, as in `-sSL`. */
const SHORT_WITH_VALUE = new Set('XHduAbeFomwTxcDKEyYzCrtQP'.split(''));
const LONG_WITH_VALUE = new Set([
  'request', 'header', 'data', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'json', 'form', 'form-string', 'user', 'user-agent', 'cookie',
  'referer', 'url', 'output', 'max-time', 'connect-timeout', 'retry', 'retry-delay', 'proxy', 'proxy-user', 'cacert', 'cert', 'key', 'write-out', 'upload-file',
  'cookie-jar', 'dump-header', 'oauth2-bearer', 'resolve', 'limit-rate', 'range', 'interface', 'cert-type', 'capath', 'config', 'user-agent', 'time-cond',
]);

const SHORT_TO_LONG: Readonly<Record<string, string>> = {
  X: 'request', H: 'header', d: 'data', u: 'user', A: 'user-agent', b: 'cookie', e: 'referer', F: 'form', o: 'output', m: 'max-time', w: 'write-out',
  T: 'upload-file', x: 'proxy', c: 'cookie-jar', D: 'dump-header', G: 'get', I: 'head', L: 'location', k: 'insecure', s: 'silent', S: 'show-error',
  v: 'verbose', i: 'include', f: 'fail', g: 'globoff',
};

const hasHeader = (headers: readonly (readonly [string, string])[], name: string): boolean =>
  headers.some(([key]) => key.toLowerCase() === name.toLowerCase());

/** Reads a cURL command. Throws when it has no URL. */
export function parseCurl(command: string): CurlRequest {
  const words = shellSplit(command.trim().replace(/^\$\s+/, ''));
  if (words[0]?.toLowerCase() === 'curl') {
    words.shift();
  }
  const options: [string, string][] = [];
  let url: string | null = null;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word.startsWith('--') && word.length > 2) {
      const [name, inline] = word.slice(2).split(/=(.*)/s);
      if (LONG_WITH_VALUE.has(name)) {
        options.push([name, inline ?? words[++i] ?? '']);
      } else {
        options.push([name, '']);
      }
    } else if (word.startsWith('-') && word.length > 1) {
      for (let k = 1; k < word.length; k++) {
        const flag = word[k];
        const name = SHORT_TO_LONG[flag] ?? flag;
        if (SHORT_WITH_VALUE.has(flag)) {
          const rest = word.slice(k + 1);
          options.push([name, rest || (words[++i] ?? '')]);
          break;
        }
        options.push([name, '']);
      }
    } else if (url === null) {
      url = word;
    }
  }
  const urlOption = options.find(([name]) => name === 'url');
  url = urlOption ? urlOption[1] : url;
  if (!url) {
    throw new Error('No URL found in the command.');
  }

  const warnings: string[] = [];
  const headers: [string, string][] = [];
  const dataParts: string[] = [];
  const form: [string, string][] = [];
  let method: string | null = null;
  let auth: CurlRequest['auth'] = null;
  let useGet = false;
  let head = false;
  let json = false;
  for (const [name, value] of options) {
    switch (name) {
      case 'request':
        method = value.toUpperCase();
        break;
      case 'header': {
        const colon = value.indexOf(':');
        if (colon > 0) {
          headers.push([value.slice(0, colon).trim(), value.slice(colon + 1).trim()]);
        }
        break;
      }
      case 'data':
      case 'data-raw':
      case 'data-binary':
      case 'data-ascii':
        if (value.startsWith('@') && name !== 'data-raw') {
          warnings.push(`The body is read from the file ${value.slice(1)}, which is not included.`);
        } else {
          dataParts.push(value);
        }
        break;
      case 'data-urlencode': {
        const equals = value.indexOf('=');
        dataParts.push(equals === -1 ? encodeURIComponent(value) : `${value.slice(0, equals)}=${encodeURIComponent(value.slice(equals + 1))}`.replace(/^=/, ''));
        break;
      }
      case 'json':
        json = true;
        dataParts.push(value);
        break;
      case 'form':
      case 'form-string': {
        const equals = value.indexOf('=');
        if (equals > 0) {
          form.push([value.slice(0, equals), value.slice(equals + 1)]);
        }
        break;
      }
      case 'user': {
        const colon = value.indexOf(':');
        auth = colon === -1 ? { user: value, password: '' } : { user: value.slice(0, colon), password: value.slice(colon + 1) };
        break;
      }
      case 'user-agent':
        headers.push(['User-Agent', value]);
        break;
      case 'referer':
        headers.push(['Referer', value]);
        break;
      case 'cookie':
        if (value.includes('=')) {
          headers.push(['Cookie', value]);
        } else {
          warnings.push(`Cookies are read from the file ${value}, which is not included.`);
        }
        break;
      case 'oauth2-bearer':
        headers.push(['Authorization', `Bearer ${value}`]);
        break;
      case 'get':
        useGet = true;
        break;
      case 'head':
        head = true;
        break;
      case 'insecure':
        warnings.push('The command skips TLS certificate checks (-k). The code does not.');
        break;
      case 'proxy':
        warnings.push('The command uses a proxy, which is not carried over.');
        break;
      case 'upload-file':
        warnings.push(`The request uploads the file ${value}, which is not included.`);
        break;
      default:
        break;
    }
  }

  if (json) {
    if (!hasHeader(headers, 'Content-Type')) {
      headers.push(['Content-Type', 'application/json']);
    }
    if (!hasHeader(headers, 'Accept')) {
      headers.push(['Accept', 'application/json']);
    }
  }
  let body: string | null = dataParts.length ? dataParts.join('&') : null;
  let target = url;
  if (useGet && body !== null) {
    target += (target.includes('?') ? '&' : '?') + body;
    body = null;
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(target)) {
    target = `http://${target}`;
  }
  if (body !== null && !hasHeader(headers, 'Content-Type')) {
    headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
  }
  const resolved = method ?? (head ? 'HEAD' : body !== null || form.length ? 'POST' : 'GET');
  return { method: resolved, url: target, headers, body, form: form.length ? form : null, auth, warnings };
}

// ---------------------------------------------------------------------------------------------------------
// Writing code
// ---------------------------------------------------------------------------------------------------------

const jsString = (text: string): string =>
  `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`;
const pyString = (text: string): string =>
  `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}'`;
const goString = (text: string): string => JSON.stringify(text);

/** The body as a parsed value when the request says it is JSON and the text parses. */
function jsonBody(request: CurlRequest): { value: unknown } | null {
  const type = request.headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? '';
  if (request.body === null || !/json/i.test(type)) {
    return null;
  }
  try {
    return { value: JSON.parse(request.body) };
  } catch {
    return null;
  }
}

const indentAfterFirst = (text: string, spaces: number): string => text.split('\n').join(`\n${' '.repeat(spaces)}`);

function pyLiteral(value: unknown, depth: number): string {
  const pad = '    '.repeat(depth + 1);
  const close = '    '.repeat(depth);
  if (value === null) {
    return 'None';
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'string') {
    return pyString(value);
  }
  if (Array.isArray(value)) {
    return value.length ? `[\n${value.map(item => `${pad}${pyLiteral(item, depth + 1)},`).join('\n')}\n${close}]` : '[]';
  }
  const entries = Object.entries(value as Record<string, unknown>);
  return entries.length ? `{\n${entries.map(([key, item]) => `${pad}${pyString(key)}: ${pyLiteral(item, depth + 1)},`).join('\n')}\n${close}}` : '{}';
}

const isFile = (value: string): boolean => value.startsWith('@');

function fetchCode(request: CurlRequest): string {
  const json = jsonBody(request);
  const headers = request.form ? request.headers.filter(([name]) => name.toLowerCase() !== 'content-type') : [...request.headers];
  const lines: string[] = [];
  const prefix: string[] = [];
  if (request.form) {
    prefix.push('const form = new FormData();');
    for (const [name, value] of request.form) {
      prefix.push(isFile(value) ? `form.append(${jsString(name)}, fileInput.files[0]); // ${value.slice(1)}` : `form.append(${jsString(name)}, ${jsString(value)});`);
    }
    prefix.push('');
  }
  if (request.method !== 'GET') {
    lines.push(`  method: ${jsString(request.method)},`);
  }
  const rows = headers.map(([name, value]) => `    ${jsString(name)}: ${jsString(value)},`);
  if (request.auth) {
    rows.push(`    'Authorization': 'Basic ' + btoa(${jsString(`${request.auth.user}:${request.auth.password}`)}),`);
  }
  if (rows.length) {
    lines.push(`  headers: {\n${rows.join('\n')}\n  },`);
  }
  if (request.form) {
    lines.push('  body: form,');
  } else if (json) {
    lines.push(`  body: JSON.stringify(${indentAfterFirst(JSON.stringify(json.value, null, 2), 2)}),`);
  } else if (request.body !== null) {
    lines.push(`  body: ${jsString(request.body)},`);
  }
  const call = lines.length ? `const response = await fetch(${jsString(request.url)}, {\n${lines.join('\n')}\n});` : `const response = await fetch(${jsString(request.url)});`;
  return [...prefix, call, 'const data = await response.text();', 'console.log(data);'].join('\n');
}

function axiosCode(request: CurlRequest): string {
  const json = jsonBody(request);
  const headers = request.form ? request.headers.filter(([name]) => name.toLowerCase() !== 'content-type') : request.headers;
  const prefix: string[] = ["import axios from 'axios';", ''];
  if (request.form) {
    prefix.push('const form = new FormData();');
    for (const [name, value] of request.form) {
      prefix.push(isFile(value) ? `form.append(${jsString(name)}, fileInput.files[0]); // ${value.slice(1)}` : `form.append(${jsString(name)}, ${jsString(value)});`);
    }
    prefix.push('');
  }
  const lines = [`  method: ${jsString(request.method.toLowerCase())},`, `  url: ${jsString(request.url)},`];
  if (headers.length) {
    lines.push(`  headers: {\n${headers.map(([name, value]) => `    ${jsString(name)}: ${jsString(value)},`).join('\n')}\n  },`);
  }
  if (request.auth) {
    lines.push(`  auth: { username: ${jsString(request.auth.user)}, password: ${jsString(request.auth.password)} },`);
  }
  if (request.form) {
    lines.push('  data: form,');
  } else if (json) {
    lines.push(`  data: ${indentAfterFirst(JSON.stringify(json.value, null, 2), 2)},`);
  } else if (request.body !== null) {
    lines.push(`  data: ${jsString(request.body)},`);
  }
  return [...prefix, `const response = await axios({\n${lines.join('\n')}\n});`, 'console.log(response.data);'].join('\n');
}

function pythonCode(request: CurlRequest): string {
  const json = jsonBody(request);
  const headers = request.form ? request.headers.filter(([name]) => name.toLowerCase() !== 'content-type') : request.headers;
  const known = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
  const lines = known.includes(request.method)
    ? [`response = requests.${request.method.toLowerCase()}(`, `    ${pyString(request.url)},`]
    : ['response = requests.request(', `    ${pyString(request.method)},`, `    ${pyString(request.url)},`];
  if (headers.length) {
    lines.push(`    headers={\n${headers.map(([name, value]) => `        ${pyString(name)}: ${pyString(value)},`).join('\n')}\n    },`);
  }
  if (request.form) {
    const fields = request.form.map(([name, value]) =>
      isFile(value) ? `        ${pyString(name)}: open(${pyString(value.slice(1))}, 'rb'),` : `        ${pyString(name)}: (None, ${pyString(value)}),`
    );
    lines.push(`    files={\n${fields.join('\n')}\n    },`);
  } else if (json) {
    lines.push(`    json=${pyLiteral(json.value, 1)},`);
  } else if (request.body !== null) {
    lines.push(`    data=${pyString(request.body)},`);
  }
  if (request.auth) {
    lines.push(`    auth=(${pyString(request.auth.user)}, ${pyString(request.auth.password)}),`);
  }
  lines.push(')');
  return ['import requests', '', ...lines, 'print(response.text)'].join('\n');
}

function goCode(request: CurlRequest): string {
  const body = request.body;
  const imports = ['fmt', 'io', 'net/http', ...(body !== null ? ['strings'] : [])].sort();
  const bodyLine = body === null ? '' : `\tbody := strings.NewReader(${body.includes('`') ? goString(body) : `\`${body}\``})\n`;
  const lines = [
    'package main',
    '',
    'import (',
    ...imports.map(name => `\t"${name}"`),
    ')',
    '',
    'func main() {',
    `${bodyLine}\treq, err := http.NewRequest(${goString(request.method)}, ${goString(request.url)}, ${body === null ? 'nil' : 'body'})`,
    '\tif err != nil {',
    '\t\tpanic(err)',
    '\t}',
    ...request.headers.map(([name, value]) => `\treq.Header.Set(${goString(name)}, ${goString(value)})`),
    ...(request.auth ? [`\treq.SetBasicAuth(${goString(request.auth.user)}, ${goString(request.auth.password)})`] : []),
    '\tresp, err := http.DefaultClient.Do(req)',
    '\tif err != nil {',
    '\t\tpanic(err)',
    '\t}',
    '\tdefer resp.Body.Close()',
    '\tdata, _ := io.ReadAll(resp.Body)',
    '\tfmt.Println(string(data))',
    '}',
  ];
  return lines.join('\n');
}

/**
 * Turns a cURL command into request code. The output starts with comment lines for anything the code cannot
 * carry over, such as a certificate or a file the command reads. A multipart form (-F) is not supported in Go.
 */
export function curlToCode(command: string, target: CurlTarget): string {
  const request = parseCurl(command);
  const notes = [...request.warnings];
  if (target === 'go' && request.form) {
    notes.push('Multipart forms (-F) are not written for Go. Build the body with mime/multipart.');
  }
  const comment = target === 'python' ? '#' : '//';
  const code = { fetch: fetchCode, axios: axiosCode, python: pythonCode, go: goCode }[target](request);
  return [...notes.map(note => `${comment} ${note}`), ...(notes.length ? [''] : []), code].join('\n');
}
