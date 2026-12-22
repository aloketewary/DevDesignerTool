import { base64Decode } from './text-tools';

const isContainerObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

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
