export interface UrlParts {
  readonly scheme: string;
  readonly username: string;
  readonly password: string;
  readonly host: string;
  readonly port: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
  readonly origin: string;
  /** Query parameters in order, percent-decoded. A repeated name appears once per value. */
  readonly params: readonly (readonly [string, string])[];
}

/**
 * Splits a URL into its parts. Text with no scheme, such as `example.com/a`, is read as https. Throws when the
 * text is not a URL.
 */
export function parseUrl(text: string): UrlParts {
  const trimmed = text.trim();
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^[a-zA-Z0-9.-]+:\d+(\/|$)/.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/\//, '')}`;
  const url = new URL(withScheme);
  return {
    scheme: url.protocol.replace(/:$/, ''),
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    host: url.hostname,
    port: url.port,
    path: url.pathname,
    query: url.search.replace(/^\?/, ''),
    fragment: url.hash.replace(/^#/, ''),
    origin: url.origin === 'null' ? '' : url.origin,
    params: [...url.searchParams.entries()],
  };
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The parts as aligned `Label: value` lines, with each query parameter on its own line. */
export function formatUrlParts(parts: UrlParts): string {
  const rows: [string, string][] = [['Scheme', parts.scheme]];
  if (parts.username || parts.password) {
    rows.push(['User', parts.username]);
    if (parts.password) {
      rows.push(['Password', parts.password]);
    }
  }
  rows.push(['Host', parts.host]);
  if (parts.port) {
    rows.push(['Port', parts.port]);
  }
  rows.push(['Path', parts.path]);
  const decodedPath = safeDecode(parts.path);
  if (decodedPath !== parts.path) {
    rows.push(['Path (decoded)', decodedPath]);
  }
  if (parts.query) {
    rows.push(['Query', parts.query]);
  }
  if (parts.fragment) {
    rows.push(['Fragment', parts.fragment]);
  }
  if (parts.origin) {
    rows.push(['Origin', parts.origin]);
  }
  const width = Math.max(...rows.map(([label]) => label.length)) + 2;
  const lines = rows.map(([label, value]) => `${`${label}:`.padEnd(width)}${value}`);
  if (parts.params.length) {
    const nameWidth = Math.max(...parts.params.map(([name]) => name.length));
    lines.push('', `Parameters (${parts.params.length}):`, ...parts.params.map(([name, value]) => `  ${name.padEnd(nameWidth)} = ${value}`));
  }
  return lines.join('\n');
}
