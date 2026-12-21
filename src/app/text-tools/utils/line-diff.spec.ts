import { diffLines } from './line-diff';

const kinds = (lines: readonly { kind: string }[]): string[] => lines.map(line => line.kind);

describe('diffLines', () => {
  it('marks identical texts as the same on both sides', () => {
    const diff = diffLines('{\n  "a": 1\n}', '{\n  "a": 1\n}')!;
    expect(kinds(diff.left)).toEqual(['same', 'same', 'same']);
    expect(kinds(diff.right)).toEqual(['same', 'same', 'same']);
  });

  it('marks a line only on the right as added', () => {
    const diff = diffLines('a\nc', 'a\nb\nc')!;
    expect(kinds(diff.left)).toEqual(['same', 'same']);
    expect(diff.right).toEqual([
      { text: 'a', kind: 'same' },
      { text: 'b', kind: 'added' },
      { text: 'c', kind: 'same' },
    ]);
  });

  it('marks a line only on the left as removed', () => {
    const diff = diffLines('a\nb\nc', 'a\nc')!;
    expect(diff.left[1]).toEqual({ text: 'b', kind: 'removed' });
    expect(kinds(diff.right)).toEqual(['same', 'same']);
  });

  it('marks a replaced line as changed on both sides', () => {
    const diff = diffLines('"name": "old"', '"name": "new"')!;
    expect(diff.left[0].kind).toBe('changed');
    expect(diff.right[0].kind).toBe('changed');
  });

  it('ignores indentation when matching lines', () => {
    const diff = diffLines('{\n"a": 1\n}', '{\n    "a": 1\n}')!;
    expect(kinds(diff.left)).toEqual(['same', 'same', 'same']);
    expect(kinds(diff.right)).toEqual(['same', 'same', 'same']);
  });

  it('ignores a trailing comma when matching lines', () => {
    const diff = diffLines('{\n  "a": 1\n}', '{\n  "a": 1,\n  "b": 2\n}')!;
    expect(kinds(diff.left)).toEqual(['same', 'same', 'same']);
    expect(diff.right[2]).toEqual({ text: '  "b": 2', kind: 'added' });
  });

  it('keeps the original text of each line', () => {
    const diff = diffLines('  "a": 1', '  "a": 2')!;
    expect(diff.left[0].text).toBe('  "a": 1');
    expect(diff.right[0].text).toBe('  "a": 2');
  });

  it('treats an empty side as all added or all removed', () => {
    expect(kinds(diffLines('', 'x\ny')!.right)).toEqual(['added', 'added']);
    expect(kinds(diffLines('x', '')!.left)).toEqual(['removed']);
    expect(diffLines('', '')).toEqual({ left: [], right: [] });
  });

  it('returns null when the inputs exceed the cell limit', () => {
    expect(diffLines('a\nb\nc', 'a\nb\nc', 10)).toBeNull();
  });
});
