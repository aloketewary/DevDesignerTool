export interface DataUri {
  readonly mime: string;
  readonly base64: boolean;
  /** The part after the comma. */
  readonly data: string;
}

/** Splits `data:image/png;base64,AAAA`. Returns `null` for text that is not a data URI. */
export function parseDataUri(text: string): DataUri | null {
  const match = /^\s*data:([^,;]*)((?:;[^,;]*)*),([\s\S]*)$/i.exec(text);
  if (!match) {
    return null;
  }
  return { mime: match[1].toLowerCase() || 'text/plain', base64: /;base64/i.test(match[2]), data: match[3].trim() };
}

/** Starts of the Base64 text of common image files. */
const SIGNATURES: readonly { readonly prefix: string; readonly mime: string }[] = [
  { prefix: 'iVBORw0KGgo', mime: 'image/png' },
  { prefix: '/9j/', mime: 'image/jpeg' },
  { prefix: 'R0lGODlh', mime: 'image/gif' },
  { prefix: 'R0lGODdh', mime: 'image/gif' },
  { prefix: 'PHN2Zy', mime: 'image/svg+xml' },
  { prefix: 'PD94bWwg', mime: 'image/svg+xml' },
  { prefix: 'AAABAA', mime: 'image/x-icon' },
];

/** The image type of raw Base64 text, from its first bytes. WebP is checked on the decoded bytes. */
export function sniffImageMime(base64: string): string | null {
  const clean = base64.replace(/\s+/g, '');
  const known = SIGNATURES.find(item => clean.startsWith(item.prefix));
  if (known) {
    return known.mime;
  }
  if (clean.startsWith('UklGR') && clean.length > 20) {
    try {
      return atob(clean.slice(0, 20)).slice(8, 12) === 'WEBP' ? 'image/webp' : null;
    } catch {
      return null;
    }
  }
  return null;
}

const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/x-icon': 'ico',
  'image/bmp': 'bmp', 'image/avif': 'avif',
};

export const fileExtension = (mime: string): string => EXTENSIONS[mime] ?? 'bin';

const MIME_BY_EXTENSION: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(EXTENSIONS).map(([mime, extension]) => [extension, mime]));

/** A file's type, falling back to its extension when the browser gives none. */
export function mimeOfFile(name: string, type: string): string {
  if (type) {
    return type;
  }
  return MIME_BY_EXTENSION[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';
}

/** Bytes of Base64 text, or `null` when it is not valid. Accepts the URL-safe alphabet and missing padding. */
export function decodeBase64(text: string): Uint8Array | null {
  const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!clean || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    return null;
  }
  try {
    const binary = atob(clean.padEnd(Math.ceil(clean.length / 4) * 4, '='));
    return Uint8Array.from(binary, char => char.charCodeAt(0));
  } catch {
    return null;
  }
}

export interface DecodedImage {
  readonly mime: string;
  readonly bytes: Uint8Array;
  /** A data URI that an `<img>` can show. */
  readonly uri: string;
}

/** Reads a pasted data URI or raw Base64 as an image. The second value is an error message when it cannot. */
export function decodeImage(text: string): { readonly image: DecodedImage | null; readonly error: string | null } {
  if (!text.trim()) {
    return { image: null, error: null };
  }
  const uri = parseDataUri(text);
  const raw = uri ? uri.data : text;
  let mime = uri && uri.mime !== 'text/plain' ? uri.mime : null;
  let bytes: Uint8Array | null;
  if (uri && !uri.base64) {
    try {
      bytes = new TextEncoder().encode(decodeURIComponent(raw));
    } catch {
      bytes = null;
    }
  } else {
    bytes = decodeBase64(raw);
  }
  if (!bytes) {
    return { image: null, error: 'That is not valid Base64 text or a valid data URI.' };
  }
  mime ??= sniffImageMime(raw);
  if (!mime || !mime.startsWith('image/')) {
    return { image: null, error: 'Could not tell what image this is. Paste a data URI that starts with data:image/ to name the type.' };
  }
  return { image: { mime, bytes, uri: `data:${mime};base64,${bytesToBase64(bytes)}` }, error: null };
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/** Length of the Base64 text for `bytes` bytes: 4 characters for every 3 bytes. */
export const base64Length = (bytes: number): number => Math.ceil(bytes / 3) * 4;
