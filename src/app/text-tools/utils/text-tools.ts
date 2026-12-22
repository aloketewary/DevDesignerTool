export type ExplodeMode = 'newlines' | 'spaces' | 'commas' | 'semicolons';
export type QuoteMode = 'none' | 'double' | 'single';

export interface SeparatorOptions {
  /** Remove the line breaks from the output. */
  tidy: boolean;
  /** Drop repeated records, keeping the first occurrence. */
  unique: boolean;
  explode: ExplodeMode;
  quotes: QuoteMode;
  delimiter: string;
  openTag: string;
  closeTag: string;
  /** Start a new line after this many records. 0 turns the interval off. */
  interval: number;
  intervalOpen: string;
  intervalClose: string;
}

export const DEFAULT_SEPARATOR: SeparatorOptions = {
  tidy: true,
  unique: true,
  explode: 'newlines',
  quotes: 'none',
  delimiter: ',',
  openTag: '',
  closeTag: '',
  interval: 0,
  intervalOpen: '',
  intervalClose: '',
};

const EXPLODE: Record<ExplodeMode, (text: string) => string[]> = {
  newlines: text => text.split(/\r?\n/),
  spaces: text => text.split(/\s+/),
  commas: text => text.split(','),
  semicolons: text => text.split(';'),
};

const QUOTE: Record<QuoteMode, string> = { none: '', double: '"', single: "'" };

/** Splits the input into trimmed, non-empty records. */
export function splitRecords(input: string, explode: ExplodeMode): string[] {
  return EXPLODE[explode](input).map(record => record.trim()).filter(record => record.length > 0);
}

/**
 * Joins records into one delimited string. Quotes and tags wrap each record. With an interval, every
 * group of records gets its own wrap and starts on a new line. Tidy removes the line breaks at the end.
 */
export function separate(input: string, options: SeparatorOptions): string {
  let records = splitRecords(input, options.explode);
  if (options.unique) {
    records = [...new Set(records)];
  }
  const quote = QUOTE[options.quotes];
  const wrapped = records.map(record => `${options.openTag}${quote}${record}${quote}${options.closeTag}`);

  let output: string;
  if (options.interval > 0) {
    const groups: string[] = [];
    for (let i = 0; i < wrapped.length; i += options.interval) {
      const chunk = wrapped.slice(i, i + options.interval).join(options.delimiter);
      groups.push(`${options.intervalOpen}${chunk}${options.intervalClose}`);
    }
    output = groups.join('\n');
  } else {
    output = wrapped.join(options.delimiter);
  }
  return options.tidy ? output.replace(/\r?\n/g, '') : output;
}

/** Standard and URL-safe alphabets both decode, so the result can be pasted from either source. */
export function base64Encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Throws `Error` when the input is not valid base64 or does not decode to UTF-8. */
export function base64Decode(text: string): string {
  const normalized = text.trim().replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function urlEncode(text: string): string {
  return encodeURIComponent(text);
}

/** Throws `URIError` for malformed escapes such as `%E0%A4%A`. */
export function urlDecode(text: string): string {
  return decodeURIComponent(text);
}

/** Pretty-prints JSON with two-space indentation. Throws `SyntaxError` with the parser's message. */
export function formatJson(text: string, indent: number | '\t' = 2): string {
  return JSON.stringify(JSON.parse(text), null, indent);
}

/** Compacts JSON to one line. Throws `SyntaxError` with the parser's message. */
export function minifyJson(text: string): string {
  return JSON.stringify(JSON.parse(text));
}

export type SortMode = 'none' | 'asc' | 'desc';

export interface LineOptions {
  trim: boolean;
  removeEmpty: boolean;
  unique: boolean;
  sort: SortMode;
}

export const DEFAULT_LINES: LineOptions = { trim: true, removeEmpty: true, unique: false, sort: 'none' };

/** Applies the line options in a fixed order: trim, drop blanks, drop repeats, then sort. */
export function transformLines(text: string, options: LineOptions): string {
  let lines = text.split(/\r?\n/);
  if (options.trim) {
    lines = lines.map(line => line.trim());
  }
  if (options.removeEmpty) {
    lines = lines.filter(line => line.length > 0);
  }
  if (options.unique) {
    lines = [...new Set(lines)];
  }
  if (options.sort === 'asc') {
    lines = [...lines].sort((a, b) => a.localeCompare(b));
  } else if (options.sort === 'desc') {
    lines = [...lines].sort((a, b) => b.localeCompare(a));
  }
  return lines.join('\n');
}

export type UuidVersion = 'v4' | 'v7' | 'v8';

function setVersionAndVariant(bytes: Uint8Array, version: number): void {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
}

function toUuidString(bytes: Uint8Array): string {
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Version 7 (RFC 9562): a 48-bit Unix millisecond timestamp, then random bits. Ids made later sort later.
 * Ids made in the same millisecond differ only in their random bits, so they are not strictly ordered.
 */
export function uuidV7(timestamp: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let ms = Math.floor(timestamp);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  setVersionAndVariant(bytes, 7);
  return toUuidString(bytes);
}

/**
 * Version 8 (RFC 9562): the standard leaves the layout to the implementation. This generator fills the
 * 122 free bits with random data, so the result is a valid version 8 id with no embedded meaning.
 */
export function uuidV8(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  setVersionAndVariant(bytes, 8);
  return toUuidString(bytes);
}

/** One UUID per line. `count` is clamped to 1..100. Version 4 uses the browser's randomUUID. */
export function uuids(count: number, version: UuidVersion = 'v4'): string {
  const safe = Math.min(100, Math.max(1, Math.floor(count)));
  const make = version === 'v7' ? () => uuidV7() : version === 'v8' ? () => uuidV8() : () => crypto.randomUUID();
  return Array.from({ length: safe }, make).join('\n');
}

export type DigestAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
export type DigestFormat = 'hex' | 'base64';

export const DIGEST_ALGORITHMS: readonly DigestAlgorithm[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

const toHex = (bytes: ArrayBuffer): string => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const toBase64 = (bytes: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(bytes)));

/**
 * Hash of the UTF-8 text. With a non-empty `key` it is an HMAC with that key instead. The browser does not
 * offer MD5, so it is not listed.
 */
export async function digest(text: string, algorithm: DigestAlgorithm, format: DigestFormat, key = ''): Promise<string> {
  const data = new TextEncoder().encode(text);
  let result: ArrayBuffer;
  if (key) {
    const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: algorithm }, false, ['sign']);
    result = await crypto.subtle.sign('HMAC', secret, data);
  } else {
    result = await crypto.subtle.digest(algorithm, data);
  }
  return format === 'hex' ? toHex(result) : toBase64(result);
}

/** SHA-256 of the UTF-8 text, as lowercase hex. */
export function sha256Hex(text: string): Promise<string> {
  return digest(text, 'SHA-256', 'hex');
}
