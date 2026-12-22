const ARGUMENT_COUNT: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;

interface Segment {
  readonly command: string;
  readonly values: readonly (number | 0 | 1)[];
}

/** Formats a number with at most `precision` decimals, no trailing zeros, no leading zero (`.5`) and no `-0`. */
export function formatCoordinate(value: number, precision: number): string {
  const factor = 10 ** precision;
  const rounded = Math.round(value * factor) / factor;
  const text = String(Object.is(rounded, -0) ? 0 : rounded);
  return text.replace(/^(-?)0\./, '$1.');
}

/** Reads path data into segments. Returns `null` for anything that is not valid path data. */
function parseSegments(data: string): Segment[] | null {
  const segments: Segment[] = [];
  let at = 0;
  const skip = () => {
    while (at < data.length && /[\s,]/.test(data[at])) {
      at++;
    }
  };
  const readNumber = (): number | null => {
    NUMBER.lastIndex = at;
    const match = NUMBER.exec(data);
    if (!match) {
      return null;
    }
    at += match[0].length;
    return Number(match[0]);
  };
  const readFlag = (): 0 | 1 | null => {
    const char = data[at];
    if (char !== '0' && char !== '1') {
      return null;
    }
    at++;
    return char === '1' ? 1 : 0;
  };

  skip();
  let current = '';
  while (at < data.length) {
    const char = data[at];
    if (/[a-zA-Z]/.test(char)) {
      if (!(char.toLowerCase() in ARGUMENT_COUNT)) {
        return null;
      }
      current = char;
      at++;
      skip();
      if (ARGUMENT_COUNT[char.toLowerCase()] === 0) {
        segments.push({ command: char, values: [] });
      }
      if (at >= data.length || /[a-zA-Z]/.test(data[at])) {
        if (ARGUMENT_COUNT[char.toLowerCase()] !== 0) {
          return null;
        }
        continue;
      }
    } else if (current === '' || ARGUMENT_COUNT[current.toLowerCase()] === 0) {
      return null;
    }
    // A run of numbers after a command repeats it. After a moveto the repeats are linetos.
    const lower = current.toLowerCase();
    const values: (number | 0 | 1)[] = [];
    for (let i = 0; i < ARGUMENT_COUNT[lower]; i++) {
      skip();
      const value = lower === 'a' && (i === 3 || i === 4) ? readFlag() : readNumber();
      if (value === null) {
        return null;
      }
      values.push(value);
    }
    segments.push({ command: current, values });
    if (lower === 'm') {
      current = current === 'm' ? 'l' : 'L';
    }
    skip();
  }
  return segments;
}

/** Whether the next number can follow without a space: `-5` after a number, or `.5` after a number that already has a dot. */
function needsSpace(previous: string, next: string): boolean {
  if (next.startsWith('-')) {
    return false;
  }
  return !(next.startsWith('.') && previous.includes('.') && !/[eE]/.test(previous));
}

/**
 * Rewrites path data in the fewest characters for a precision: rounded numbers, no extra spaces, a command
 * letter only when it changes. Commands stay as they are, so the shape is the same up to the rounding.
 * Returns `null` when `data` is not valid path data, so the caller can keep the original.
 */
export function minifyPath(data: string, precision: number): string | null {
  const segments = parseSegments(data);
  if (!segments || segments.length === 0) {
    return null;
  }
  let out = '';
  let lastCommand = '';
  let lastNumber = '';
  for (const segment of segments) {
    const repeats = segment.command === lastCommand && !/[mMzZ]/.test(segment.command);
    if (!repeats) {
      out += segment.command;
      lastNumber = '';
    }
    for (const value of segment.values) {
      const text = formatCoordinate(value, precision);
      out += lastNumber && needsSpace(lastNumber, text) ? ` ${text}` : text;
      lastNumber = text;
    }
    lastCommand = segment.command;
  }
  return out;
}
