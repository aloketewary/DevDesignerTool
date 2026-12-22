/** A small seeded random source (mulberry32), so the same seed always gives the same data. */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A whole number from min to max, both included. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  float(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }
}

type Range = readonly [number, number];
type Node =
  | { readonly kind: 'seq'; readonly items: readonly Node[] }
  | { readonly kind: 'alt'; readonly options: readonly Node[] }
  | { readonly kind: 'char'; readonly text: string }
  | { readonly kind: 'set'; readonly ranges: readonly Range[]; readonly negate: boolean }
  | { readonly kind: 'rep'; readonly node: Node; readonly min: number; readonly max: number | null };

const EMPTY: Node = { kind: 'seq', items: [] };
const DIGITS: readonly Range[] = [[48, 57]];
const WORD: readonly Range[] = [[48, 57], [65, 90], [95, 95], [97, 122]];
const SPACE: readonly Range[] = [[32, 32]];
/** What `.` and a negated set draw from. Plain letters and digits keep the result readable. */
const PLAIN: readonly Range[] = [[48, 57], [65, 90], [97, 122]];
const SIMPLE_ESCAPES: Readonly<Record<string, number>> = { n: 10, t: 9, r: 13, f: 12, v: 11, '0': 0 };

const unsupported = (what: string): Error => new Error(`${what} is not supported in a pattern.`);

class PatternParser {
  private pos = 0;

  constructor(private readonly source: string) {}

  parse(): Node {
    const node = this.alternation();
    if (this.pos < this.source.length) {
      throw new Error(`Unbalanced ")" in pattern.`);
    }
    return node;
  }

  private alternation(): Node {
    const options = [this.sequence()];
    while (this.source[this.pos] === '|') {
      this.pos++;
      options.push(this.sequence());
    }
    return options.length === 1 ? options[0] : { kind: 'alt', options };
  }

  private sequence(): Node {
    const items: Node[] = [];
    while (this.pos < this.source.length && this.source[this.pos] !== '|' && this.source[this.pos] !== ')') {
      items.push(this.quantified(this.atom()));
    }
    return { kind: 'seq', items };
  }

  private atom(): Node {
    const ch = this.source[this.pos++];
    switch (ch) {
      case '(':
        return this.group();
      case '[':
        return this.set();
      case '.':
        return { kind: 'set', ranges: PLAIN, negate: false };
      case '^':
      case '$':
        return EMPTY;
      case '\\':
        return this.escape();
      case '*':
      case '+':
      case '?':
        throw new Error(`Nothing to repeat before "${ch}" in pattern.`);
      default:
        return { kind: 'char', text: ch };
    }
  }

  private group(): Node {
    if (this.source[this.pos] === '?') {
      const rest = this.source.slice(this.pos);
      if (/^\?(=|!|<=|<!)/.test(rest)) {
        throw unsupported('A lookahead or lookbehind');
      }
      if (rest.startsWith('?:')) {
        this.pos += 2;
      } else if (rest.startsWith('?<')) {
        const end = this.source.indexOf('>', this.pos);
        if (end < 0) {
          throw new Error('Unclosed group name in pattern.');
        }
        this.pos = end + 1;
      } else {
        throw unsupported('This group type');
      }
    }
    const inner = this.alternation();
    if (this.source[this.pos] !== ')') {
      throw new Error('Unclosed "(" in pattern.');
    }
    this.pos++;
    return inner;
  }

  private escape(): Node {
    const ch = this.source[this.pos++];
    if (ch === undefined) {
      throw new Error('Pattern ends with a lone backslash.');
    }
    if (ch === 'b' || ch === 'B') {
      return EMPTY;
    }
    const cls = classRanges(ch);
    if (cls) {
      return { kind: 'set', ranges: cls.ranges, negate: cls.negate };
    }
    return { kind: 'char', text: String.fromCodePoint(this.escapedCode(ch)) };
  }

  /** The code point of an escape that stands for one character. `ch` is the letter after the backslash. */
  private escapedCode(ch: string): number {
    if (/[1-9]/.test(ch) || ch === 'k') {
      throw unsupported('A back reference');
    }
    if (ch in SIMPLE_ESCAPES) {
      return SIMPLE_ESCAPES[ch];
    }
    const hex = ch === 'x' ? 2 : ch === 'u' ? 4 : 0;
    if (hex) {
      const digits = this.source.slice(this.pos, this.pos + hex);
      if (!new RegExp(`^[0-9a-fA-F]{${hex}}$`).test(digits)) {
        throw new Error(`Bad \\${ch} escape in pattern.`);
      }
      this.pos += hex;
      return parseInt(digits, 16);
    }
    return ch.codePointAt(0)!;
  }

  private set(): Node {
    const negate = this.source[this.pos] === '^';
    if (negate) {
      this.pos++;
    }
    const ranges: Range[] = [];
    let closed = false;
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos++];
      if (ch === ']') {
        closed = true;
        break;
      }
      const low = this.setMember(ch, ranges);
      if (low === null) {
        continue;
      }
      if (this.source[this.pos] === '-' && this.source[this.pos + 1] !== undefined && this.source[this.pos + 1] !== ']') {
        this.pos++;
        const high = this.setMember(this.source[this.pos++], ranges);
        if (high === null || high < low) {
          throw new Error('Bad range in a character class of the pattern.');
        }
        ranges.push([low, high]);
      } else {
        ranges.push([low, low]);
      }
    }
    if (!closed) {
      throw new Error('Unclosed "[" in pattern.');
    }
    return { kind: 'set', ranges, negate };
  }

  /** Reads one member of a class. A \d, \w or \s adds its ranges and returns null. Anything else returns its code point. */
  private setMember(ch: string, ranges: Range[]): number | null {
    if (ch !== '\\') {
      return ch.codePointAt(0)!;
    }
    const next = this.source[this.pos++];
    if (next === undefined) {
      throw new Error('Pattern ends with a lone backslash.');
    }
    const cls = classRanges(next);
    if (cls) {
      if (cls.negate) {
        throw unsupported('\\D, \\W or \\S inside a character class');
      }
      ranges.push(...cls.ranges);
      return null;
    }
    return next === 'b' ? 8 : this.escapedCode(next);
  }

  private quantified(atom: Node): Node {
    const ch = this.source[this.pos];
    let min: number;
    let max: number | null;
    if (ch === '*') {
      [min, max] = [0, null];
    } else if (ch === '+') {
      [min, max] = [1, null];
    } else if (ch === '?') {
      [min, max] = [0, 1];
    } else if (ch === '{') {
      const found = /^\{(\d+)(?:(,)(\d*))?\}/.exec(this.source.slice(this.pos));
      if (!found) {
        return atom;
      }
      min = Number(found[1]);
      max = found[2] ? (found[3] ? Number(found[3]) : null) : min;
      if (max !== null && max < min) {
        throw new Error('A repeat count in the pattern has its maximum below its minimum.');
      }
      this.pos += found[0].length - 1;
    } else {
      return atom;
    }
    this.pos++;
    if (this.source[this.pos] === '?') {
      this.pos++;
    }
    return { kind: 'rep', node: atom, min, max };
  }
}

function classRanges(ch: string): { ranges: readonly Range[]; negate: boolean } | null {
  switch (ch) {
    case 'd':
      return { ranges: DIGITS, negate: false };
    case 'D':
      return { ranges: DIGITS, negate: true };
    case 'w':
      return { ranges: WORD, negate: false };
    case 'W':
      return { ranges: WORD, negate: true };
    case 's':
      return { ranges: SPACE, negate: false };
    case 'S':
      return { ranges: SPACE, negate: true };
    default:
      return null;
  }
}

const parsed = new Map<string, Node>();

function drawFrom(ranges: readonly Range[], rng: Rng): string {
  let total = 0;
  for (const [low, high] of ranges) {
    total += high - low + 1;
  }
  let offset = rng.int(0, total - 1);
  for (const [low, high] of ranges) {
    const size = high - low + 1;
    if (offset < size) {
      return String.fromCodePoint(low + offset);
    }
    offset -= size;
  }
  return '';
}

const inRanges = (code: number, ranges: readonly Range[]): boolean => ranges.some(([low, high]) => code >= low && code <= high);

function emit(node: Node, rng: Rng, unboundedMax: number): string {
  switch (node.kind) {
    case 'seq':
      return node.items.map(item => emit(item, rng, unboundedMax)).join('');
    case 'alt':
      return emit(rng.pick(node.options), rng, unboundedMax);
    case 'char':
      return node.text;
    case 'set': {
      if (!node.negate) {
        return drawFrom(node.ranges, rng);
      }
      for (let attempt = 0; attempt < 60; attempt++) {
        const candidate = drawFrom(PLAIN, rng);
        if (!inRanges(candidate.codePointAt(0)!, node.ranges)) {
          return candidate;
        }
      }
      return '-';
    }
    case 'rep': {
      const high = node.max ?? Math.max(node.min, unboundedMax);
      const count = rng.int(node.min, high);
      let text = '';
      for (let index = 0; index < count; index++) {
        text += emit(node.node, rng, unboundedMax);
      }
      return text;
    }
  }
}

/**
 * Builds one string that matches a regular expression. Handles literals, classes, `\d \w \s`, groups,
 * alternation and the usual repeat counts. Lookarounds and back references throw. `unboundedMax` caps
 * how many times `*`, `+` and `{n,}` repeat.
 */
export function generateFromPattern(source: string, rng: Rng, unboundedMax: number): string {
  let node = parsed.get(source);
  if (!node) {
    node = new PatternParser(source).parse();
    parsed.set(source, node);
  }
  return emit(node, rng, unboundedMax);
}
