import { base64Decode } from './text-tools';

export type DiffKind = 'added' | 'removed' | 'changed';

export interface JsonDiffEntry {
  /** Path to the value, for example `$.user.tags[2]`. */
  readonly path: string;
  readonly kind: DiffKind;
  readonly left?: string;
  readonly right?: string;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const isContainerObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function childPath(path: string, key: string): string {
  return IDENTIFIER.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}

/** Compact JSON text for a value, used in the diff so each entry fits on one line. */
const show = (value: unknown): string => JSON.stringify(value) ?? 'undefined';

/**
 * Walks two parsed JSON values side by side. Objects match keys, arrays match positions. Anything that
 * differs and is not a container is reported as changed. Results come in document order.
 */
export function jsonDiff(left: unknown, right: unknown, path = '$', out: JsonDiffEntry[] = []): JsonDiffEntry[] {
  if (isContainerObject(left) && isContainerObject(right)) {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])];
    for (const key of keys) {
      const at = childPath(path, key);
      const inLeft = Object.prototype.hasOwnProperty.call(left, key);
      const inRight = Object.prototype.hasOwnProperty.call(right, key);
      if (inLeft && !inRight) {
        out.push({ path: at, kind: 'removed', left: show(left[key]) });
      } else if (!inLeft && inRight) {
        out.push({ path: at, kind: 'added', right: show(right[key]) });
      } else {
        jsonDiff(left[key], right[key], at, out);
      }
    }
    return out;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    const length = Math.max(left.length, right.length);
    for (let i = 0; i < length; i++) {
      const at = `${path}[${i}]`;
      if (i >= right.length) {
        out.push({ path: at, kind: 'removed', left: show(left[i]) });
      } else if (i >= left.length) {
        out.push({ path: at, kind: 'added', right: show(right[i]) });
      } else {
        jsonDiff(left[i], right[i], at, out);
      }
    }
    return out;
  }
  if (left !== right) {
    out.push({ path, kind: 'changed', left: show(left), right: show(right) });
  }
  return out;
}

/** One line per difference: `changed $.name: "a" -> "b"`. Empty when the documents match. */
export function formatDiff(entries: readonly JsonDiffEntry[]): string {
  return entries.map(entry => {
    switch (entry.kind) {
      case 'added':
        return `added ${entry.path}: ${entry.right}`;
      case 'removed':
        return `removed ${entry.path}: ${entry.left}`;
      case 'changed':
        return `changed ${entry.path}: ${entry.left} -> ${entry.right}`;
    }
  }).join('\n');
}

export interface JwtTime {
  readonly claim: 'iat' | 'nbf' | 'exp';
  readonly iso: string;
  /** Only set for `exp`: true when the token's expiry is in the past. */
  readonly expired?: boolean;
}

export interface DecodedJwt {
  readonly header: unknown;
  readonly payload: unknown;
  readonly times: readonly JwtTime[];
}

/**
 * Decodes a JWT's header and payload. The signature is not checked, so the result says nothing about
 * whether the token is genuine. Throws when the token does not have three parts or a part is not JSON.
 */
export function decodeJwt(token: string, now: number = Date.now()): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('A JWT has three dot-separated parts.');
  }
  const header: unknown = JSON.parse(base64Decode(parts[0]));
  const payload: unknown = JSON.parse(base64Decode(parts[1]));
  const times: JwtTime[] = [];
  if (isContainerObject(payload)) {
    for (const claim of ['iat', 'nbf', 'exp'] as const) {
      const seconds = payload[claim];
      if (typeof seconds === 'number') {
        const iso = new Date(seconds * 1000).toISOString();
        times.push(claim === 'exp' ? { claim, iso, expired: seconds * 1000 < now } : { claim, iso });
      }
    }
  }
  return { header, payload, times };
}

/**
 * Reads a timestamp typed by the user. Integers are Unix time: 11 or more digits are read as milliseconds,
 * fewer as seconds. Anything else is parsed as a date string. Returns null when nothing parses.
 */
export function parseTime(input: string): number | null {
  const text = input.trim();
  if (!text) {
    return null;
  }
  if (/^-?\d+$/.test(text)) {
    const value = Number(text);
    return Math.abs(value) >= 1e11 ? value : value * 1000;
  }
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface TimeInfo {
  readonly iso: string;
  readonly utc: string;
  readonly local: string;
  readonly seconds: number;
  readonly milliseconds: number;
}

export function describeTime(milliseconds: number): TimeInfo {
  const date = new Date(milliseconds);
  return {
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: date.toString(),
    seconds: Math.floor(milliseconds / 1000),
    milliseconds,
  };
}
