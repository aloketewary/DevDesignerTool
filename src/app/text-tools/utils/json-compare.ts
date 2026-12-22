export type RowKind = 'same' | 'added' | 'removed' | 'changed';

/** One line of a formatted document. `markStart` and `markEnd` bound the changed value, or are -1. */
export interface DiffCell {
  no: number;
  text: string;
  markStart: number;
  markEnd: number;
}

/** A row of the side-by-side view. A side is null where the other document has a line this one lacks. */
export interface DiffRow {
  kind: RowKind;
  left: DiffCell | null;
  right: DiffCell | null;
  /** Set when the value changed type, for example `number → string`. */
  hint: string | null;
  /** Number of the run of changed rows this row belongs to, counted from 1. Null for unchanged rows. */
  block: number | null;
  blockStart: boolean;
}

/** Stands in for a run of unchanged rows that the view hides. */
export interface DiffFold {
  kind: 'fold';
  count: number;
}

export type DiffItem = DiffRow | DiffFold;

export interface CompareEntry {
  readonly kind: 'added' | 'removed' | 'changed';
  /** For example `$.items[2].qty`. */
  readonly path: string;
  readonly left: string | null;
  readonly right: string | null;
}

export interface JsonComparison {
  readonly rows: DiffRow[];
  readonly entries: readonly CompareEntry[];
  /** How many separate runs of changed rows there are. */
  readonly blocks: number;
  readonly added: number;
  readonly removed: number;
  readonly changed: number;
}

export interface CompareOptions {
  /** When true, arrays match as sets: the same items in another order are not a difference. */
  readonly ignoreArrayOrder: boolean;
}

interface Context {
  readonly entries: CompareEntry[];
  readonly ignoreOrder: boolean;
}

/** Keys that identify an item when every object in both arrays has one, in the order they are tried. */
const IDENTITY_KEYS = ['id', '_id', 'uuid', 'key', 'name', 'sku', 'slug', 'code'];
/** Above this many table cells the alignment falls back to pairing items by position. */
const MAX_ALIGN_CELLS = 4_000_000;
const MAX_SHOWN = 160;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isContainer = (value: unknown): boolean => typeof value === 'object' && value !== null;
const hasOwn = (target: object, key: string): boolean => Object.prototype.hasOwnProperty.call(target, key);

function typeName(value: unknown): string {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}

function short(value: unknown): string {
  const text = JSON.stringify(value) ?? 'undefined';
  return text.length > MAX_SHOWN ? `${text.slice(0, MAX_SHOWN)}…` : text;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const childPath = (path: string, key: string): string => (IDENTIFIER.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`);

const cell = (text: string, markStart = -1, markEnd = -1): DiffCell => ({ no: 0, text, markStart, markEnd });
const row = (kind: RowKind, left: DiffCell | null, right: DiffCell | null, hint: string | null = null): DiffRow => ({
  kind,
  left,
  right,
  hint,
  block: null,
  blockStart: false,
});
const indent = (depth: number): string => '  '.repeat(depth);

function lastIndex<T>(list: readonly T[], test: (item: T) => boolean): number {
  for (let i = list.length - 1; i >= 0; i--) {
    if (test(list[i])) {
      return i;
    }
  }
  return -1;
}

/** Adds a comma to the last line a side has in this group of rows. */
function addComma(rows: readonly DiffRow[], side: 'left' | 'right'): void {
  for (let i = rows.length - 1; i >= 0; i--) {
    const target = rows[i][side];
    if (target) {
      target.text += ',';
      return;
    }
  }
}

/** Formatted lines for a value, two-space indented. `label` is a key prefix such as `"id": `. */
function renderLines(value: unknown, label: string, depth: number): string[] {
  const pad = indent(depth);
  if (Array.isArray(value)) {
    if (!value.length) {
      return [`${pad}${label}[]`];
    }
    const body = value.flatMap((item, index) => withComma(renderLines(item, '', depth + 1), index < value.length - 1));
    return [`${pad}${label}[`, ...body, `${pad}]`];
  }
  if (isObject(value)) {
    const keys = Object.keys(value);
    if (!keys.length) {
      return [`${pad}${label}{}`];
    }
    const body = keys.flatMap((key, index) =>
      withComma(renderLines(value[key], `${JSON.stringify(key)}: `, depth + 1), index < keys.length - 1)
    );
    return [`${pad}${label}{`, ...body, `${pad}}`];
  }
  return [`${pad}${label}${JSON.stringify(value) ?? 'null'}`];
}

function withComma(lines: string[], comma: boolean): string[] {
  if (comma) {
    lines[lines.length - 1] += ',';
  }
  return lines;
}

function oneSided(kind: 'added' | 'removed', value: unknown, label: string, depth: number): DiffRow[] {
  return renderLines(value, label, depth).map(text =>
    kind === 'removed' ? row(kind, cell(text), null) : row(kind, null, cell(text))
  );
}

// ---------------------------------------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------------------------------------

/** A string that is equal for equal values, whatever the order of object keys. */
function canon(value: unknown, ignoreOrder: boolean): string {
  if (Array.isArray(value)) {
    const parts = value.map(item => canon(item, ignoreOrder));
    if (ignoreOrder) {
      parts.sort();
    }
    return `[${parts.join(',')}]`;
  }
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map(key => `${JSON.stringify(key)}:${canon(value[key], ignoreOrder)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** The key that names each item, when every item in both arrays is an object with a unique string or number there. */
function identityKey(left: readonly unknown[], right: readonly unknown[]): string | null {
  if (left.length + right.length < 2) {
    return null;
  }
  return (
    IDENTITY_KEYS.find(key =>
      [left, right].every(items => {
        const seen = new Set<string>();
        return items.every(item => {
          if (!isObject(item) || !hasOwn(item, key) || !['string', 'number'].includes(typeof item[key])) {
            return false;
          }
          const token = `${typeof item[key]}:${item[key]}`;
          if (seen.has(token)) {
            return false;
          }
          seen.add(token);
          return true;
        });
      })
    ) ?? null
  );
}

interface Slot {
  readonly value: unknown;
  readonly index: number;
  readonly token: string;
}

interface Op {
  readonly left: number | null;
  readonly right: number | null;
}

/** Pairs of equal tokens, in order, that make up a longest common subsequence. */
function anchors(a: readonly string[], b: readonly string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  if (n * m > MAX_ALIGN_CELLS) {
    return [];
  }
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] =
        a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return pairs;
}

/**
 * Lines the two item lists up. Equal tokens are anchors. Between anchors, items that carry an identity are
 * removed or added, because a different identity is a different item. Items without one are paired by
 * position, so an edited item shows its changed fields instead of a removal and an addition.
 */
function align(a: readonly Slot[], b: readonly Slot[], byIdentity: boolean): Op[] {
  const found = anchors(a.map(slot => slot.token), b.map(slot => slot.token));
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  for (const [ai, bj] of [...found, [a.length, b.length] as [number, number]]) {
    const leftCount = ai - i;
    const rightCount = bj - j;
    const paired = byIdentity ? 0 : Math.min(leftCount, rightCount);
    for (let k = 0; k < paired; k++) {
      ops.push({ left: i + k, right: j + k });
    }
    for (let k = paired; k < leftCount; k++) {
      ops.push({ left: i + k, right: null });
    }
    for (let k = paired; k < rightCount; k++) {
      ops.push({ left: null, right: j + k });
    }
    if (ai < a.length && bj < b.length) {
      ops.push({ left: ai, right: bj });
    }
    i = ai + 1;
    j = bj + 1;
  }
  return ops;
}

/** Keys of both objects. Keys only the right side has are placed after the key that precedes them there. */
function mergeKeys(left: readonly string[], right: readonly string[]): string[] {
  const merged = [...left];
  const inLeft = new Set(left);
  let anchor = -1;
  for (const key of right) {
    if (inLeft.has(key)) {
      anchor = merged.indexOf(key);
    } else {
      anchor++;
      merged.splice(anchor, 0, key);
    }
  }
  return merged;
}

// ---------------------------------------------------------------------------------------------------------
// Walking the two documents
// ---------------------------------------------------------------------------------------------------------

function diffValue(left: unknown, right: unknown, label: string, depth: number, path: string, ctx: Context): DiffRow[] {
  if (isObject(left) && isObject(right)) {
    return diffObjects(left, right, label, depth, path, ctx);
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return diffArrays(left, right, label, depth, path, ctx);
  }
  const hint = typeName(left) === typeName(right) ? null : `${typeName(left)} → ${typeName(right)}`;
  if (isContainer(left) || isContainer(right)) {
    ctx.entries.push({ kind: 'changed', path, left: short(left), right: short(right) });
    const a = renderLines(left, label, depth);
    const b = renderLines(right, label, depth);
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
      row(i < a.length && i < b.length ? 'changed' : i < a.length ? 'removed' : 'added', i < a.length ? cell(a[i]) : null, i < b.length ? cell(b[i]) : null, i === 0 ? hint : null)
    );
  }
  const pad = `${indent(depth)}${label}`;
  const leftText = JSON.stringify(left) ?? 'null';
  const rightText = JSON.stringify(right) ?? 'null';
  if (left === right) {
    return [row('same', cell(`${pad}${leftText}`), cell(`${pad}${rightText}`))];
  }
  ctx.entries.push({ kind: 'changed', path, left: leftText, right: rightText });
  return [
    row(
      'changed',
      cell(`${pad}${leftText}`, pad.length, pad.length + leftText.length),
      cell(`${pad}${rightText}`, pad.length, pad.length + rightText.length),
      hint
    ),
  ];
}

function diffObjects(left: Record<string, unknown>, right: Record<string, unknown>, label: string, depth: number, path: string, ctx: Context): DiffRow[] {
  const pad = `${indent(depth)}${label}`;
  const keys = mergeKeys(Object.keys(left), Object.keys(right));
  if (!keys.length) {
    return [row('same', cell(`${pad}{}`), cell(`${pad}{}`))];
  }
  const rows: DiffRow[] = [row('same', cell(`${pad}{`), cell(`${pad}{`))];
  const lastLeft = lastIndex(keys, key => hasOwn(left, key));
  const lastRight = lastIndex(keys, key => hasOwn(right, key));
  keys.forEach((key, index) => {
    const keyLabel = `${JSON.stringify(key)}: `;
    const at = childPath(path, key);
    const inLeft = hasOwn(left, key);
    const inRight = hasOwn(right, key);
    let group: DiffRow[];
    if (inLeft && inRight) {
      group = diffValue(left[key], right[key], keyLabel, depth + 1, at, ctx);
    } else if (inLeft) {
      ctx.entries.push({ kind: 'removed', path: at, left: short(left[key]), right: null });
      group = oneSided('removed', left[key], keyLabel, depth + 1);
    } else {
      ctx.entries.push({ kind: 'added', path: at, left: null, right: short(right[key]) });
      group = oneSided('added', right[key], keyLabel, depth + 1);
    }
    if (inLeft && index !== lastLeft) {
      addComma(group, 'left');
    }
    if (inRight && index !== lastRight) {
      addComma(group, 'right');
    }
    rows.push(...group);
  });
  rows.push(row('same', cell(`${indent(depth)}}`), cell(`${indent(depth)}}`)));
  return rows;
}

function diffArrays(left: unknown[], right: unknown[], label: string, depth: number, path: string, ctx: Context): DiffRow[] {
  const pad = `${indent(depth)}${label}`;
  if (!left.length && !right.length) {
    return [row('same', cell(`${pad}[]`), cell(`${pad}[]`))];
  }
  const key = identityKey(left, right);
  const slots = (items: unknown[]): Slot[] => {
    const list = items.map((value, index) => ({
      value,
      index,
      token: key ? `${typeof (value as Record<string, unknown>)[key]}:${(value as Record<string, unknown>)[key]}` : canon(value, ctx.ignoreOrder),
    }));
    return ctx.ignoreOrder ? list.sort((x, y) => (x.token < y.token ? -1 : x.token > y.token ? 1 : x.index - y.index)) : list;
  };
  const a = slots(left);
  const b = slots(right);
  const ops = align(a, b, key !== null);
  const rows: DiffRow[] = [row('same', cell(`${pad}[`), cell(`${pad}[`))];
  const lastLeft = lastIndex(ops, op => op.left !== null);
  const lastRight = lastIndex(ops, op => op.right !== null);
  ops.forEach((op, index) => {
    const from = op.left === null ? null : a[op.left];
    const to = op.right === null ? null : b[op.right];
    let group: DiffRow[] = [];
    if (from && to) {
      group = diffValue(from.value, to.value, '', depth + 1, `${path}[${from.index}]`, ctx);
    } else if (from) {
      ctx.entries.push({ kind: 'removed', path: `${path}[${from.index}]`, left: short(from.value), right: null });
      group = oneSided('removed', from.value, '', depth + 1);
    } else if (to) {
      ctx.entries.push({ kind: 'added', path: `${path}[${to.index}]`, left: null, right: short(to.value) });
      group = oneSided('added', to.value, '', depth + 1);
    }
    if (from && index !== lastLeft) {
      addComma(group, 'left');
    }
    if (to && index !== lastRight) {
      addComma(group, 'right');
    }
    rows.push(...group);
  });
  rows.push(row('same', cell(`${indent(depth)}]`), cell(`${indent(depth)}]`)));
  return rows;
}

/**
 * Compares two parsed JSON documents and returns an aligned, side-by-side line view plus a list of the
 * differences by path. Object keys match by name, so key order never counts. Arrays match by an identity key
 * (`id`, `name`, `sku` and similar) when every item has one, and by equal content otherwise.
 */
export function compareJson(left: unknown, right: unknown, options: CompareOptions): JsonComparison {
  const ctx: Context = { entries: [], ignoreOrder: options.ignoreArrayOrder };
  const rows = diffValue(left, right, '', 0, '$', ctx);

  let leftNo = 0;
  let rightNo = 0;
  let blocks = 0;
  let previousChanged = false;
  for (const item of rows) {
    if (item.left) {
      item.left.no = ++leftNo;
    }
    if (item.right) {
      item.right.no = ++rightNo;
    }
    const changed = item.kind !== 'same';
    if (changed) {
      item.blockStart = !previousChanged;
      blocks += item.blockStart ? 1 : 0;
      item.block = blocks;
    }
    previousChanged = changed;
  }
  const count = (kind: CompareEntry['kind']): number => ctx.entries.filter(entry => entry.kind === kind).length;
  return { rows, entries: ctx.entries, blocks, added: count('added'), removed: count('removed'), changed: count('changed') };
}

/** Hides unchanged rows more than `context` rows away from a change. Each hidden run becomes one fold. */
export function foldRows(rows: readonly DiffRow[], context: number): DiffItem[] {
  const keep = new Array<boolean>(rows.length).fill(false);
  rows.forEach((item, index) => {
    if (item.kind !== 'same') {
      for (let k = Math.max(0, index - context); k <= Math.min(rows.length - 1, index + context); k++) {
        keep[k] = true;
      }
    }
  });
  const items: DiffItem[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (keep[i]) {
      items.push(rows[i]);
      continue;
    }
    let end = i;
    while (end < rows.length && !keep[end]) {
      end++;
    }
    if (end - i === 1) {
      items.push(rows[i]);
    } else {
      items.push({ kind: 'fold', count: end - i });
    }
    i = end - 1;
  }
  return items;
}

/** One line per difference: `changed $.name: "a" -> "b"`. */
export function formatReport(entries: readonly CompareEntry[]): string {
  return entries
    .map(entry => {
      switch (entry.kind) {
        case 'added':
          return `added ${entry.path}: ${entry.right}`;
        case 'removed':
          return `removed ${entry.path}: ${entry.left}`;
        case 'changed':
          return `changed ${entry.path}: ${entry.left} -> ${entry.right}`;
      }
    })
    .join('\n');
}
