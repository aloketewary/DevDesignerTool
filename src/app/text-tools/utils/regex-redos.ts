import { GroupNode, ParsedRegex, QuantNode, RegexNode, RegexSpan } from './regex-ast';
import { ANY_CHAR, CharSet, NO_CHARS, has, intersect, intersects, sampleChar, union } from './regex-charset';

export type RedosKind = 'nested' | 'alternation' | 'polynomial';

export interface RedosFinding extends RegexSpan {
  readonly kind: RedosKind;
  /** `high` can run for exponential time. `medium` grows with a power of the input length. */
  readonly severity: 'high' | 'medium';
  /** The offending part of the pattern. */
  readonly source: string;
  readonly message: string;
  readonly fix: string;
  /** A character the vulnerable part accepts, used to build a test input. Null when there is none to show. */
  readonly attackChar: string | null;
  /** The chars the vulnerable part accepts, for choosing a character that ends the attack. */
  readonly attackSet: CharSet;
  /** For `polynomial`, the power of the input length. For the others it is 0. */
  readonly degree: number;
}

/** A repeat with no upper limit, or one so large it behaves like it. Small fixed counts like `{3}` are not loops. */
const LOOP_FROM = 8;
const isLoop = (node: QuantNode): boolean => node.max === Infinity || node.max >= LOOP_FROM;
/** A repeat whose length can vary, so the same text can be shared out among repeats in different ways. */
const isVariable = (node: QuantNode): boolean => node.max > 1 && node.min < node.max;

function nodeChars(node: RegexNode): CharSet {
  switch (node.type) {
    case 'char':
    case 'set':
      return node.set;
    case 'assert':
      return NO_CHARS;
    case 'backref':
      return ANY_CHAR;
    case 'quant':
      return nodeChars(node.child);
    default:
      return isLookaround(node) ? NO_CHARS : union(...node.alternatives.map(seqChars));
  }
}

const seqChars = (nodes: readonly RegexNode[]): CharSet => union(...nodes.map(nodeChars));

const isLookaround = (group: GroupNode): boolean => group.kind !== 'capture' && group.kind !== 'named' && group.kind !== 'plain';

function nodeNullable(node: RegexNode): boolean {
  switch (node.type) {
    case 'char':
    case 'set':
      return false;
    case 'assert':
    case 'backref':
      return true;
    case 'quant':
      return node.min === 0 || nodeNullable(node.child);
    default:
      return isLookaround(node) || node.alternatives.some(seqNullable);
  }
}

const seqNullable = (nodes: readonly RegexNode[]): boolean => nodes.every(nodeNullable);

function nodeFirst(node: RegexNode): CharSet {
  switch (node.type) {
    case 'char':
    case 'set':
      return node.set;
    case 'assert':
      return NO_CHARS;
    case 'backref':
      return ANY_CHAR;
    case 'quant':
      return node.max === 0 ? NO_CHARS : nodeFirst(node.child);
    default:
      return isLookaround(node) ? NO_CHARS : union(...node.alternatives.map(seqFirst));
  }
}

/** The characters a match of the sequence can begin with. */
function seqFirst(nodes: readonly RegexNode[]): CharSet {
  const sets: CharSet[] = [];
  for (const node of nodes) {
    sets.push(nodeFirst(node));
    if (!nodeNullable(node)) {
      break;
    }
  }
  return union(...sets);
}

/** Opens groups that only sit in the sequence, so `a+(b*)c*` reads as `a+ b* c*`. */
function flatten(nodes: readonly RegexNode[]): RegexNode[] {
  return nodes.flatMap(node =>
    node.type === 'group' && !isLookaround(node) && node.alternatives.length === 1 ? flatten(node.alternatives[0]) : [node]
  );
}

/** True when the text opens and closes the same number of groups, so it reads as a whole piece of a pattern. */
const balanced = (text: string): boolean => {
  const plain = text.replace(/\\./g, '').replace(/\[[^\]]*\]/g, '');
  return (plain.match(/\(/g) ?? []).length === (plain.match(/\)/g) ?? []).length;
};

const short = (text: string): string => (text.length > 40 ? `${text.slice(0, 37)}...` : text);

function withinOther(finding: RedosFinding, others: readonly RedosFinding[]): boolean {
  return others.some(
    other =>
      other !== finding &&
      other.kind === finding.kind &&
      other.start <= finding.start &&
      other.end >= finding.end &&
      (other.start < finding.start || other.end > finding.end)
  );
}

/** Every node in the tree that holds a sequence, so each one can be checked. */
function sequences(alternatives: readonly (readonly RegexNode[])[], visit: (nodes: readonly RegexNode[]) => void, quants: (node: QuantNode) => void): void {
  for (const nodes of alternatives) {
    visit(nodes);
    for (const node of nodes) {
      const target = node.type === 'quant' ? node.child : node;
      if (node.type === 'quant') {
        quants(node);
      }
      if (target.type === 'group') {
        sequences(target.alternatives, visit, quants);
      }
    }
  }
}

/** A sequence of single-character atoms, one set per position. Null when it holds anything else. */
function fixedSets(nodes: readonly RegexNode[]): CharSet[] | null {
  const sets: CharSet[] = [];
  for (const node of nodes) {
    if (node.type !== 'char' && node.type !== 'set') {
      return null;
    }
    sets.push(node.set);
  }
  return sets;
}

function nestedFindings(pattern: string, loop: QuantNode, out: RedosFinding[]): void {
  const group = loop.child;
  if (group.type !== 'group' || isLookaround(group) || !isLoop(loop)) {
    return;
  }
  for (const alternative of group.alternatives) {
    const body = flatten(alternative);
    for (const [index, node] of body.entries()) {
      if (node.type !== 'quant' || !isVariable(node)) {
        continue;
      }
      const inner = nodeChars(node.child);
      const head = body.slice(0, index);
      const tail = body.slice(index + 1);
      const tailOverlaps = seqNullable(tail) || intersects(seqFirst(tail), inner);
      const nextStarts = seqNullable(head) || intersects(seqFirst(head), inner);
      if (!tailOverlaps || !nextStarts) {
        continue;
      }
      const innerSource = pattern.slice(node.start, node.end);
      const loopSource = pattern.slice(loop.start, loop.end);
      out.push({
        kind: 'nested',
        severity: 'high',
        start: loop.start,
        end: loop.end,
        source: loopSource,
        message: `The repeat ${short(innerSource)} sits inside the repeat ${short(loopSource)}. When the match fails, the engine tries every way of splitting the text between the two repeats, so the time can double with each extra character (exponential).`,
        fix: 'Drop one of the two repeats (for example (a+)+ is the same as a+), put a required separator between iterations, or cap the length with {1,50}.',
        attackChar: sampleChar(inner),
        attackSet: inner,
        degree: 0,
      });
      return;
    }
  }
}

function alternationFindings(pattern: string, loop: QuantNode, out: RedosFinding[]): void {
  const group = loop.child;
  if (group.type !== 'group' || isLookaround(group) || !isLoop(loop) || group.alternatives.length < 2) {
    return;
  }
  const start = union(...group.alternatives.map(seqFirst));
  const options = group.alternatives.map(alternative => ({ nodes: alternative, sets: fixedSets(alternative) }));
  for (let i = 0; i < options.length; i++) {
    for (let j = i + 1; j < options.length; j++) {
      const [first, second] = [options[i], options[j]];
      if (!first.sets || !second.sets || !first.sets.length || !second.sets.length) {
        continue;
      }
      const [shorter, longer] = first.sets.length <= second.sets.length ? [first, second] : [second, first];
      const shorterSets = shorter.sets as CharSet[];
      const longerSets = longer.sets as CharSet[];
      if (!shorterSets.every((set, index) => intersects(set, longerSets[index]))) {
        continue;
      }
      const rest = longerSets.slice(shorterSets.length);
      const ambiguous = rest.length === 0 || intersects(rest[0], start);
      if (!ambiguous) {
        continue;
      }
      const firstSource = pattern.slice(first.nodes[0].start, first.nodes[first.nodes.length - 1].end);
      const secondSource = pattern.slice(second.nodes[0].start, second.nodes[second.nodes.length - 1].end);
      const shared = intersect(shorterSets[0], longerSets[0]);
      out.push({
        kind: 'alternation',
        severity: 'high',
        start: loop.start,
        end: loop.end,
        source: pattern.slice(loop.start, loop.end),
        message: `The alternatives ${short(firstSource)} and ${short(secondSource)} can match the same text, and they are repeated. The engine tries each split of the text between them when the match fails (exponential).`,
        fix: 'Make the alternatives start differently, merge them (a|aa becomes a+), or order and anchor them so only one can match at a position.',
        attackChar: sampleChar(shared),
        attackSet: shared,
        degree: 0,
      });
    }
  }
}

function polynomialFindings(pattern: string, nodes: readonly RegexNode[], out: RedosFinding[]): void {
  let chain: QuantNode[] = [];
  const finish = (): void => {
    if (chain.length >= 2) {
      const overlap = chain.map(node => nodeChars(node.child)).reduce((a, b) => intersect(a, b));
      const shared = overlap.length ? overlap : nodeChars(chain[0].child);
      const start = chain[0].start;
      const end = chain[chain.length - 1].end;
      out.push({
        kind: 'polynomial',
        severity: 'medium',
        start,
        end,
        source: balanced(pattern.slice(start, end)) ? pattern.slice(start, end) : chain.map(node => pattern.slice(node.start, node.end)).join(' ... '),
        message: `${chain.length} repeats in a row can match the same characters: ${chain.map(node => short(pattern.slice(node.start, node.end))).join(' then ')}. When the match fails, the time grows with the input length to the power ${chain.length}.`,
        fix: 'Merge the repeats into one, or put a required character that the repeats cannot match between them.',
        attackChar: sampleChar(shared),
        attackSet: shared,
        degree: chain.length,
      });
    }
    chain = [];
  };
  for (const node of flatten(nodes)) {
    if (node.type === 'quant' && node.max === Infinity && node.child.type !== 'group') {
      const last = chain[chain.length - 1];
      if (last && !intersects(nodeChars(last.child), nodeChars(node.child))) {
        finish();
      }
      chain.push(node);
    } else if (!nodeNullable(node)) {
      finish();
    }
  }
  finish();
}

/**
 * Looks for the shapes that make a backtracking engine slow down sharply on text that almost matches: a repeat inside
 * a repeat, repeated alternatives that match the same text, and neighbouring repeats over the same characters.
 * This reads the pattern only. It finds the common cases and is not a proof that a pattern is safe.
 */
export function findRedos(parsed: ParsedRegex, pattern: string): RedosFinding[] {
  const found: RedosFinding[] = [];
  sequences(
    parsed.alternatives,
    nodes => polynomialFindings(pattern, nodes, found),
    loop => {
      nestedFindings(pattern, loop, found);
      alternationFindings(pattern, loop, found);
    }
  );
  const seen = new Set<string>();
  return found
    .filter(finding => !withinOther(finding, found))
    .filter(finding => {
      const key = `${finding.kind}:${finding.start}:${finding.end}:${finding.message}`;
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .sort((a, b) => (a.severity === b.severity ? a.start - b.start : a.severity === 'high' ? -1 : 1));
}

/** A character that is not in `set`, so the end of an attack input cannot be absorbed by the repeat. */
export function attackEnd(set: CharSet): string {
  for (const char of ['!', '~', '#', '\n', '\u0001']) {
    if (!has(set, char.charCodeAt(0))) {
      return char;
    }
  }
  return '\u0001';
}

/** Builds a test input that makes a vulnerable pattern work hard: many repeats of one accepted character, then a different one. */
export function attackInput(finding: RedosFinding, length: number): string | null {
  return finding.attackChar === null ? null : finding.attackChar.repeat(length) + attackEnd(finding.attackSet);
}
