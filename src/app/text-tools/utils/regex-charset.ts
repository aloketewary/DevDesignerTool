/** Inclusive code point ranges, sorted and not touching each other. */
export type CharSet = readonly (readonly [number, number])[];

const MAX_CODE_POINT = 0x10ffff;

export const NO_CHARS: CharSet = [];
export const ANY_CHAR: CharSet = [[0, MAX_CODE_POINT]];

export function normalize(ranges: readonly (readonly [number, number])[]): CharSet {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [low, high] of sorted) {
    const last = merged[merged.length - 1];
    if (last && low <= last[1] + 1) {
      last[1] = Math.max(last[1], high);
    } else {
      merged.push([low, high]);
    }
  }
  return merged;
}

export const union = (...sets: CharSet[]): CharSet => normalize(sets.flat());

export function negate(set: CharSet): CharSet {
  const result: [number, number][] = [];
  let next = 0;
  for (const [low, high] of set) {
    if (low > next) {
      result.push([next, low - 1]);
    }
    next = high + 1;
  }
  if (next <= MAX_CODE_POINT) {
    result.push([next, MAX_CODE_POINT]);
  }
  return result;
}

export function intersects(a: CharSet, b: CharSet): boolean {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i][1] < b[j][0]) {
      i++;
    } else if (b[j][1] < a[i][0]) {
      j++;
    } else {
      return true;
    }
  }
  return false;
}

export function intersect(a: CharSet, b: CharSet): CharSet {
  const result: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const low = Math.max(a[i][0], b[j][0]);
    const high = Math.min(a[i][1], b[j][1]);
    if (low <= high) {
      result.push([low, high]);
    }
    if (a[i][1] < b[j][1]) {
      i++;
    } else {
      j++;
    }
  }
  return result;
}

export const single = (code: number): CharSet => [[code, code]];
export const range = (low: number, high: number): CharSet => [[low, high]];
export const has = (set: CharSet, code: number): boolean => set.some(([low, high]) => code >= low && code <= high);

export const DIGIT: CharSet = range(48, 57);
export const WORD: CharSet = normalize([[48, 57], [65, 90], [95, 95], [97, 122]]);
export const SPACE: CharSet = normalize([
  [9, 13],
  [32, 32],
  [160, 160],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
  [0xfeff, 0xfeff],
]);
/** What `.` leaves out unless the `s` flag is set. */
export const LINE_BREAKS: CharSet = normalize([[10, 10], [13, 13], [0x2028, 0x2029]]);

/** Adds the other case of every ASCII letter. Other scripts are left alone, which is enough for overlap checks. */
export function foldCase(set: CharSet): CharSet {
  const extra: [number, number][] = [];
  for (const [low, high] of set) {
    const upperLow = Math.max(low, 65);
    const upperHigh = Math.min(high, 90);
    if (upperLow <= upperHigh) {
      extra.push([upperLow + 32, upperHigh + 32]);
    }
    const lowerLow = Math.max(low, 97);
    const lowerHigh = Math.min(high, 122);
    if (lowerLow <= lowerHigh) {
      extra.push([lowerLow - 32, lowerHigh - 32]);
    }
  }
  return normalize([...set, ...extra]);
}

/** A character a person can type from the set, preferring a letter, then a digit. Null when the set is empty. */
export function sampleChar(set: CharSet): string | null {
  for (const code of [97, 49, 120, 32, 46, 45, 95]) {
    if (has(set, code)) {
      return String.fromCharCode(code);
    }
  }
  for (const [low, high] of set) {
    const code = Math.max(low, 33);
    if (code <= Math.min(high, 126)) {
      return String.fromCharCode(code);
    }
  }
  return set.length ? String.fromCodePoint(set[0][0]) : null;
}
