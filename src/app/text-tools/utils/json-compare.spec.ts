import { compareJson, DiffItem, DiffRow, foldRows, formatReport } from './json-compare';

const compare = (left: unknown, right: unknown, ignoreArrayOrder = false) => compareJson(left, right, { ignoreArrayOrder });
const texts = (rows: readonly DiffRow[], side: 'left' | 'right'): (string | null)[] => rows.map(item => item[side]?.text ?? null);
const kinds = (rows: readonly DiffRow[]): string[] => rows.map(item => item.kind);
const summary = (result: ReturnType<typeof compare>): string[] => result.entries.map(entry => `${entry.kind} ${entry.path}`);

describe('compareJson', () => {
  it('reports nothing for equal documents, whatever the key order', () => {
    const result = compare({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 });
    expect(result.entries).toEqual([]);
    expect(result.blocks).toBe(0);
    expect(kinds(result.rows).every(kind => kind === 'same')).toBeTrue();
    expect(texts(result.rows, 'right')).toEqual(texts(result.rows, 'left'));
  });

  it('marks the changed value on both sides', () => {
    const result = compare({ a: 1 }, { a: 2 });
    expect(texts(result.rows, 'left')).toEqual(['{', '  "a": 1', '}']);
    expect(texts(result.rows, 'right')).toEqual(['{', '  "a": 2', '}']);
    expect(kinds(result.rows)).toEqual(['same', 'changed', 'same']);
    const line = result.rows[1];
    expect(line.left!.text.slice(line.left!.markStart, line.left!.markEnd)).toBe('1');
    expect(line.right!.text.slice(line.right!.markStart, line.right!.markEnd)).toBe('2');
    expect(summary(result)).toEqual(['changed $.a']);
    expect(result.changed).toBe(1);
  });

  it('leaves a blank on the side that lacks a key, and keeps commas right on each side', () => {
    const result = compare({ a: 1, b: 2 }, { a: 1 });
    expect(texts(result.rows, 'left')).toEqual(['{', '  "a": 1,', '  "b": 2', '}']);
    expect(texts(result.rows, 'right')).toEqual(['{', '  "a": 1', null, '}']);
    expect(kinds(result.rows)).toEqual(['same', 'same', 'removed', 'same']);
    expect(result.removed).toBe(1);
  });

  it('places a key only the right side has next to the key before it', () => {
    const result = compare({ a: 1, c: 3 }, { a: 1, b: 2, c: 3 });
    expect(texts(result.rows, 'right')).toEqual(['{', '  "a": 1,', '  "b": 2,', '  "c": 3', '}']);
    expect(texts(result.rows, 'left')).toEqual(['{', '  "a": 1,', null, '  "c": 3', '}']);
    expect(kinds(result.rows)).toEqual(['same', 'same', 'added', 'same', 'same']);
  });

  it('shows a whole added object as added rows and counts it once', () => {
    const result = compare({}, { a: { x: 1, y: [2] } });
    expect(kinds(result.rows)).toEqual(['same', 'added', 'added', 'added', 'added', 'added', 'added', 'same']);
    expect(summary(result)).toEqual(['added $.a']);
  });

  it('flags a type change and names it', () => {
    const result = compare({ a: 1 }, { a: '1' });
    expect(result.rows[1].hint).toBe('number → string');
    expect(compare({ a: 1 }, { a: 2 }).rows[1].hint).toBeNull();
  });

  it('reports an object that became an array as one change', () => {
    const result = compare({ a: { x: 1 } }, { a: [1] });
    expect(summary(result)).toEqual(['changed $.a']);
    expect(result.rows.find(item => item.hint)!.hint).toBe('object → array');
  });

  it('shows a removed first array item as one removal, not a shift of every item', () => {
    const items = [{ qty: 1 }, { qty: 2 }, { qty: 3 }];
    const result = compare(items, items.slice(1));
    expect(summary(result)).toEqual(['removed $[0]']);
  });

  it('shows an edited item with no identity as changed fields', () => {
    const result = compare([{ n: 'a' }, { n: 'b' }], [{ n: 'a' }, { n: 'c' }]);
    expect(summary(result)).toEqual(['changed $[1].n']);
  });

  it('matches items by an identity key', () => {
    const result = compare([{ id: 1, v: 1 }, { id: 2, v: 2 }], [{ id: 2, v: 20 }]);
    expect(summary(result)).toEqual(['removed $[0]', 'changed $[1].v']);
  });

  it('treats a moved item as removed and added unless array order is ignored', () => {
    expect(summary(compare(['admin', 'dev'], ['dev', 'admin']))).toEqual(['removed $[0]', 'added $[1]']);
    expect(compare(['admin', 'dev'], ['dev', 'admin'], true).entries).toEqual([]);
    expect(compare([{ id: 2 }, { id: 1 }], [{ id: 1 }, { id: 2 }], true).entries).toEqual([]);
  });

  it('still reports real differences when array order is ignored', () => {
    const result = compare([{ id: 2, v: 1 }, { id: 1, v: 1 }], [{ id: 1, v: 1 }, { id: 2, v: 5 }], true);
    expect(summary(result)).toEqual(['changed $[0].v']);
  });

  it('renders empty containers on one line', () => {
    const result = compare({ a: {}, b: [] }, { a: {}, b: [] });
    expect(texts(result.rows, 'left')).toEqual(['{', '  "a": {},', '  "b": []', '}']);
  });

  it('numbers the lines of each side on its own', () => {
    const result = compare({ a: 1, b: 2 }, { a: 1 });
    expect(result.rows.map(item => item.left?.no)).toEqual([1, 2, 3, 4]);
    expect(result.rows.map(item => item.right?.no)).toEqual([1, 2, undefined, 3]);
  });

  it('numbers separate runs of changes, and marks where each starts', () => {
    const result = compare({ a: 1, b: 2, c: 3 }, { a: 9, b: 2, c: 8 });
    expect(result.blocks).toBe(2);
    expect(result.rows.map(item => item.block)).toEqual([null, 1, null, 2, null]);
    expect(result.rows.filter(item => item.blockStart).length).toBe(2);
  });

  it('compares plain values at the top level', () => {
    expect(summary(compare(1, 2))).toEqual(['changed $']);
    expect(compare('a', 'a').entries).toEqual([]);
  });

  it('writes paths for keys that are not identifiers', () => {
    expect(summary(compare({ 'a-b': 1 }, { 'a-b': 2 }))).toEqual(['changed $["a-b"]']);
  });
});

describe('foldRows', () => {
  const folds = (items: readonly DiffItem[]): string[] => items.map(item => (item.kind === 'fold' ? `fold ${item.count}` : item.kind));

  it('keeps context around each change and folds the rest', () => {
    const left = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, i]));
    const right = { ...left, k6: 'x' };
    const result = compare(left, right);
    expect(folds(foldRows(result.rows, 1))).toEqual(['fold 6', 'same', 'changed', 'same', 'fold 5']);
  });

  it('does not fold a single row', () => {
    const result = compare({ a: 1, b: 2, c: 3, d: 4 }, { a: 1, b: 2, c: 3, d: 9 });
    expect(foldRows(result.rows, 1).some(item => item.kind === 'fold')).toBeTrue();
    expect(foldRows(result.rows, 3).some(item => item.kind === 'fold')).toBeFalse();
  });
});

describe('formatReport', () => {
  it('lists each difference on one line', () => {
    const result = compare({ a: 1, b: 2 }, { a: 5, c: 3 });
    expect(formatReport(result.entries)).toBe('changed $.a: 1 -> 5\nadded $.c: 3\nremoved $.b: 2');
  });
});
