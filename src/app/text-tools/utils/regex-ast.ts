import {
  ANY_CHAR,
  CharSet,
  DIGIT,
  LINE_BREAKS,
  NO_CHARS,
  SPACE,
  WORD,
  foldCase,
  negate,
  single,
  union,
} from './regex-charset';

export interface RegexSpan {
  readonly start: number;
  readonly end: number;
}

/** A literal character. Runs of these are joined when explained. */
export interface CharNode extends RegexSpan {
  readonly type: 'char';
  readonly code: number;
  readonly set: CharSet;
}

/** `.`, a shorthand such as `\d`, or a `[...]` class. `text` is how it reads in a sentence, like "a digit (0-9)". */
export interface SetNode extends RegexSpan {
  readonly type: 'set';
  readonly set: CharSet;
  readonly text: string;
}

export interface AssertNode extends RegexSpan {
  readonly type: 'assert';
  readonly kind: 'start' | 'end' | 'boundary' | 'notBoundary';
}

export interface BackrefNode extends RegexSpan {
  readonly type: 'backref';
  readonly ref: number | string;
  /** The group the reference points at. */
  readonly index: number;
}

export type GroupKind = 'capture' | 'named' | 'plain' | 'ahead' | 'notAhead' | 'behind' | 'notBehind';

export interface GroupNode extends RegexSpan {
  readonly type: 'group';
  readonly kind: GroupKind;
  /** Capture group number from 1, or 0 for a group that does not capture. */
  readonly index: number;
  readonly name: string | null;
  /** The opening text, such as `(?<year>`. */
  readonly open: string;
  readonly alternatives: readonly (readonly RegexNode[])[];
}

export interface QuantNode extends RegexSpan {
  readonly type: 'quant';
  readonly min: number;
  /** `Infinity` when the repeat has no upper limit. */
  readonly max: number;
  readonly lazy: boolean;
  /** Where the quantifier text itself starts. */
  readonly quantStart: number;
  readonly child: Exclude<RegexNode, QuantNode>;
}

export type RegexNode = CharNode | SetNode | AssertNode | BackrefNode | GroupNode | QuantNode;

export interface ParsedRegex {
  readonly alternatives: readonly (readonly RegexNode[])[];
  /** Every capture group, in the order of its opening parenthesis. */
  readonly groups: readonly GroupNode[];
}

const CONTROL_NAMES: Readonly<Record<number, string>> = {
  0: 'null character',
  8: 'backspace',
  9: 'tab',
  10: 'line feed',
  11: 'vertical tab',
  12: 'form feed',
  13: 'carriage return',
  32: 'space',
  160: 'non-breaking space',
};

/** How a character reads inside a class list: `a`, `space`, `tab`, or `U+00E9` when it cannot be shown. */
export function classChar(code: number): string {
  const name = CONTROL_NAMES[code];
  if (name) {
    return name;
  }
  return code > 32 && code < 127 ? String.fromCharCode(code) : `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/** How a single literal character reads in a sentence. */
export function literalText(code: number): string {
  const name = CONTROL_NAMES[code];
  if (name) {
    return name === 'space' || name === 'tab' ? `a ${name}` : `the ${name}`;
  }
  return code > 32 && code < 127 ? `the character "${String.fromCharCode(code)}"` : `the character U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

interface Shorthand {
  readonly set: CharSet;
  readonly long: string;
  readonly short: string;
}

const SHORTHANDS: Readonly<Record<string, Shorthand>> = {
  d: { set: DIGIT, long: 'a digit (0-9)', short: 'digits' },
  D: { set: negate(DIGIT), long: 'a character that is not a digit', short: 'non-digits' },
  w: { set: WORD, long: 'a word character (letter, digit or underscore)', short: 'word characters' },
  W: { set: negate(WORD), long: 'a character that is not a word character', short: 'non-word characters' },
  s: { set: SPACE, long: 'a whitespace character', short: 'whitespace' },
  S: { set: negate(SPACE), long: 'a non-whitespace character', short: 'non-whitespace' },
};

const SIMPLE_ESCAPES: Readonly<Record<string, number>> = { n: 10, r: 13, t: 9, f: 12, v: 11 };

/** Counts capture groups and collects the names, before parsing, so `\1` and `\k<name>` can be told from other escapes. */
function scanGroups(source: string): { count: number; names: ReadonlySet<string> } {
  let count = 0;
  const names = new Set<string>();
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '\\') {
      i++;
    } else if (inClass) {
      inClass = char !== ']';
    } else if (char === '[') {
      inClass = true;
    } else if (char === '(') {
      if (source[i + 1] !== '?') {
        count++;
      } else if (source[i + 2] === '<' && source[i + 3] !== '=' && source[i + 3] !== '!') {
        count++;
        const end = source.indexOf('>', i);
        if (end > 0) {
          names.add(source.slice(i + 3, end));
        }
      }
    }
  }
  return { count, names };
}

type ClassAtom = { readonly kind: 'char'; readonly code: number } | { readonly kind: 'set'; readonly set: CharSet; readonly short: string };

class Parser {
  private pos = 0;
  private readonly groups: GroupNode[] = [];
  private groupCount = 0;
  private readonly total: number;
  private readonly names: ReadonlySet<string>;
  private readonly ignoreCase: boolean;
  private readonly dotAll: boolean;
  private readonly unicode: boolean;

  constructor(private readonly source: string, flags: string) {
    const scan = scanGroups(source);
    this.total = scan.count;
    this.names = scan.names;
    this.ignoreCase = flags.includes('i');
    this.dotAll = flags.includes('s');
    this.unicode = flags.includes('u');
  }

  parse(): ParsedRegex {
    const alternatives = this.disjunction();
    if (this.pos < this.source.length) {
      throw new Error('Unmatched ")"');
    }
    return { alternatives, groups: [...this.groups].sort((a, b) => a.index - b.index) };
  }

  private disjunction(): RegexNode[][] {
    const alternatives = [this.sequence()];
    while (this.source[this.pos] === '|') {
      this.pos++;
      alternatives.push(this.sequence());
    }
    return alternatives;
  }

  private sequence(): RegexNode[] {
    const nodes: RegexNode[] = [];
    while (this.pos < this.source.length && this.source[this.pos] !== '|' && this.source[this.pos] !== ')') {
      nodes.push(this.term());
    }
    return nodes;
  }

  private term(): RegexNode {
    const atom = this.atom();
    const quantifier = this.quantifier();
    if (!quantifier) {
      return atom;
    }
    if (atom.type === 'assert') {
      throw new Error('Nothing to repeat');
    }
    return { type: 'quant', ...quantifier, child: atom, start: atom.start, end: this.pos };
  }

  private quantifier(): { min: number; max: number; lazy: boolean; quantStart: number } | null {
    const quantStart = this.pos;
    const char = this.source[this.pos];
    let min: number;
    let max: number;
    if (char === '*') {
      [min, max] = [0, Infinity];
      this.pos++;
    } else if (char === '+') {
      [min, max] = [1, Infinity];
      this.pos++;
    } else if (char === '?') {
      [min, max] = [0, 1];
      this.pos++;
    } else if (char === '{') {
      const found = /^\{(\d+)(,(\d*))?\}/.exec(this.source.slice(this.pos, this.pos + 24));
      if (!found) {
        return null;
      }
      min = Number(found[1]);
      max = found[2] === undefined ? min : found[3] === '' ? Infinity : Number(found[3]);
      if (max < min) {
        throw new Error('Numbers out of order in {} quantifier');
      }
      this.pos += found[0].length;
    } else {
      return null;
    }
    const lazy = this.source[this.pos] === '?';
    if (lazy) {
      this.pos++;
    }
    return { min, max, lazy, quantStart };
  }

  private atom(): Exclude<RegexNode, QuantNode> {
    const start = this.pos;
    const char = this.source[this.pos];
    switch (char) {
      case '(':
        return this.group();
      case '[':
        return this.charClass();
      case '.':
        this.pos++;
        return {
          type: 'set',
          set: this.dotAll ? ANY_CHAR : negate(LINE_BREAKS),
          text: this.dotAll ? 'any character, including line breaks' : 'any character except a line break',
          start,
          end: this.pos,
        };
      case '^':
        this.pos++;
        return { type: 'assert', kind: 'start', start, end: this.pos };
      case '$':
        this.pos++;
        return { type: 'assert', kind: 'end', start, end: this.pos };
      case '\\':
        return this.escape();
      case '*':
      case '+':
      case '?':
        throw new Error('Nothing to repeat');
      default: {
        const code = this.source.codePointAt(this.pos) ?? 0;
        this.pos += code > 0xffff ? 2 : 1;
        return this.charNode(code, start);
      }
    }
  }

  private charNode(code: number, start: number): CharNode {
    const set = single(code);
    return { type: 'char', code, set: this.ignoreCase ? foldCase(set) : set, start, end: this.pos };
  }

  private group(): GroupNode {
    const start = this.pos;
    this.pos++;
    let kind: GroupKind = 'capture';
    let name: string | null = null;
    if (this.source[this.pos] === '?') {
      const next = this.source[this.pos + 1];
      if (next === ':') {
        kind = 'plain';
        this.pos += 2;
      } else if (next === '=') {
        kind = 'ahead';
        this.pos += 2;
      } else if (next === '!') {
        kind = 'notAhead';
        this.pos += 2;
      } else if (next === '<' && (this.source[this.pos + 2] === '=' || this.source[this.pos + 2] === '!')) {
        kind = this.source[this.pos + 2] === '=' ? 'behind' : 'notBehind';
        this.pos += 3;
      } else if (next === '<') {
        const end = this.source.indexOf('>', this.pos);
        if (end < 0) {
          throw new Error('Invalid capture group name');
        }
        kind = 'named';
        name = this.source.slice(this.pos + 2, end);
        this.pos = end + 1;
      } else {
        throw new Error('Invalid group');
      }
    }
    const open = this.source.slice(start, this.pos);
    const index = kind === 'capture' || kind === 'named' ? ++this.groupCount : 0;
    const alternatives = this.disjunction();
    if (this.source[this.pos] !== ')') {
      throw new Error('Missing ")"');
    }
    this.pos++;
    const node: GroupNode = { type: 'group', kind, index, name, open, alternatives, start, end: this.pos };
    if (index) {
      this.groups.push(node);
    }
    return node;
  }

  private escape(): Exclude<RegexNode, QuantNode> {
    const start = this.pos;
    this.pos++;
    if (this.pos >= this.source.length) {
      throw new Error('\\ at end of pattern');
    }
    const char = this.source[this.pos];
    const shorthand = SHORTHANDS[char];
    if (shorthand) {
      this.pos++;
      return { type: 'set', set: shorthand.set, text: shorthand.long, start, end: this.pos };
    }
    if (char === 'b' || char === 'B') {
      this.pos++;
      return { type: 'assert', kind: char === 'b' ? 'boundary' : 'notBoundary', start, end: this.pos };
    }
    if (/[1-9]/.test(char)) {
      const digits = /^\d+/.exec(this.source.slice(this.pos))![0];
      if (Number(digits) <= this.total) {
        this.pos += digits.length;
        return { type: 'backref', ref: Number(digits), index: Number(digits), start, end: this.pos };
      }
    }
    if (char === 'k' && this.names.size > 0 && this.source[this.pos + 1] === '<') {
      const end = this.source.indexOf('>', this.pos);
      const name = end > 0 ? this.source.slice(this.pos + 2, end) : '';
      if (!this.names.has(name)) {
        throw new Error('Invalid named reference');
      }
      this.pos = end + 1;
      return { type: 'backref', ref: name, index: 0, start, end: this.pos };
    }
    if ((char === 'p' || char === 'P') && this.unicode && this.source[this.pos + 1] === '{') {
      const end = this.source.indexOf('}', this.pos);
      if (end < 0) {
        throw new Error('Invalid property name');
      }
      const property = this.source.slice(this.pos + 2, end);
      this.pos = end + 1;
      return {
        type: 'set',
        set: ANY_CHAR,
        text: char === 'p' ? `a character with the Unicode property ${property}` : `a character without the Unicode property ${property}`,
        start,
        end: this.pos,
      };
    }
    return this.charNode(this.charEscape(), start);
  }

  /** Reads the escapes that stand for one character. The position is just after the backslash. */
  private charEscape(): number {
    const char = this.source[this.pos];
    const rest = this.source.slice(this.pos + 1, this.pos + 9);
    if (char in SIMPLE_ESCAPES) {
      this.pos++;
      return SIMPLE_ESCAPES[char];
    }
    if (char === '0' && !/^\d/.test(rest)) {
      this.pos++;
      return 0;
    }
    if (/[0-7]/.test(char)) {
      const octal = /^[0-7]{1,3}/.exec(this.source.slice(this.pos))![0];
      this.pos += octal.length;
      return parseInt(octal, 8);
    }
    if (char === 'x') {
      const hex = /^[0-9a-fA-F]{2}/.exec(rest);
      if (hex) {
        this.pos += 3;
        return parseInt(hex[0], 16);
      }
    }
    if (char === 'u') {
      const braced = this.unicode ? /^\{([0-9a-fA-F]{1,6})\}/.exec(rest) : null;
      if (braced) {
        this.pos += 1 + braced[0].length;
        return parseInt(braced[1], 16);
      }
      const hex = /^[0-9a-fA-F]{4}/.exec(rest);
      if (hex) {
        this.pos += 5;
        return parseInt(hex[0], 16);
      }
    }
    if (char === 'c' && /^[A-Za-z]/.test(rest)) {
      this.pos += 2;
      return rest.charCodeAt(0) % 32;
    }
    const code = this.source.codePointAt(this.pos) ?? 0;
    this.pos += code > 0xffff ? 2 : 1;
    return code;
  }

  private classAtom(): ClassAtom {
    if (this.source[this.pos] !== '\\') {
      const code = this.source.codePointAt(this.pos) ?? 0;
      this.pos += code > 0xffff ? 2 : 1;
      return { kind: 'char', code };
    }
    this.pos++;
    if (this.pos >= this.source.length) {
      throw new Error('\\ at end of pattern');
    }
    const shorthand = SHORTHANDS[this.source[this.pos]];
    if (shorthand) {
      this.pos++;
      return { kind: 'set', set: shorthand.set, short: shorthand.short };
    }
    if (this.source[this.pos] === 'b') {
      this.pos++;
      return { kind: 'char', code: 8 };
    }
    return { kind: 'char', code: this.charEscape() };
  }

  private charClass(): SetNode {
    const start = this.pos;
    this.pos++;
    const negated = this.source[this.pos] === '^';
    if (negated) {
      this.pos++;
    }
    const items: string[] = [];
    const sets: CharSet[] = [];
    const addChar = (code: number): void => {
      items.push(classChar(code));
      sets.push(single(code));
    };
    for (;;) {
      if (this.pos >= this.source.length) {
        throw new Error('Unterminated character class');
      }
      if (this.source[this.pos] === ']') {
        this.pos++;
        break;
      }
      const atom = this.classAtom();
      if (atom.kind === 'set') {
        items.push(atom.short);
        sets.push(atom.set);
        continue;
      }
      if (this.source[this.pos] === '-' && this.pos + 1 < this.source.length && this.source[this.pos + 1] !== ']') {
        this.pos++;
        const end = this.classAtom();
        if (end.kind === 'char') {
          if (end.code < atom.code) {
            throw new Error('Range out of order in character class');
          }
          items.push(`${classChar(atom.code)} to ${classChar(end.code)}`);
          sets.push([[atom.code, end.code]]);
        } else {
          addChar(atom.code);
          addChar(45);
          items.push(end.short);
          sets.push(end.set);
        }
        continue;
      }
      addChar(atom.code);
    }
    const members = union(...sets);
    const folded = this.ignoreCase ? foldCase(members) : members;
    const set = negated ? negate(folded) : folded;
    let text: string;
    if (!items.length) {
      text = negated ? 'any character' : 'nothing (an empty class never matches)';
    } else {
      text = `${negated ? 'any character except' : 'one character from'}: ${items.join(', ')}`;
    }
    return { type: 'set', set: items.length || negated ? set : NO_CHARS, text, start, end: this.pos };
  }
}

/** Parses a JavaScript pattern. Throws an Error for a pattern the engine would reject. */
export function parseRegex(source: string, flags: string): ParsedRegex {
  return new Parser(source, flags).parse();
}
