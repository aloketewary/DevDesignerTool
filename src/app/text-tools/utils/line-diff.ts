export type DiffKind = 'same' | 'removed' | 'added' | 'changed';

export interface DiffLine {
  readonly text: string;
  readonly kind: DiffKind;
}

export interface LineDiff {
  readonly left: readonly DiffLine[];
  readonly right: readonly DiffLine[];
}

/** Upper bound on LCS table cells. Larger inputs skip highlighting so the browser keeps its memory. */
export const MAX_DIFF_CELLS = 4_000_000;

function splitLines(text: string): string[] {
  return text === '' ? [] : text.split('\n');
}

/** Trimmed line without a trailing comma, so adding a key after a line does not mark that line as changed. */
function matchKey(line: string): string {
  return line.trim().replace(/,$/, '');
}

/**
 * Line diff of two texts. Lines match when they are equal after trimming, so indentation changes
 * alone do not count. A run of removed lines next to added lines is marked as changed on both sides.
 * Returns null when the inputs are too large to diff.
 */
export function diffLines(left: string, right: string, maxCells: number = MAX_DIFF_CELLS): LineDiff | null {
  const a = splitLines(left);
  const b = splitLines(right);
  const n = a.length;
  const m = b.length;
  if ((n + 1) * (m + 1) > maxCells) {
    return null;
  }

  const keyA = a.map(matchKey);
  const keyB = b.map(matchKey);
  const width = m + 1;
  // lcs[i * width + j] is the length of the longest common subsequence of a[i..] and b[j..].
  const lcs = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i * width + j] =
        keyA[i] === keyB[j]
          ? lcs[(i + 1) * width + j + 1] + 1
          : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
    }
  }

  const leftKinds: DiffKind[] = a.map(() => 'same');
  const rightKinds: DiffKind[] = b.map(() => 'same');
  let removed: number[] = [];
  let added: number[] = [];
  const flush = (): void => {
    for (const i of removed) {
      leftKinds[i] = added.length ? 'changed' : 'removed';
    }
    for (const j of added) {
      rightKinds[j] = removed.length ? 'changed' : 'added';
    }
    removed = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (keyA[i] === keyB[j]) {
      flush();
      i++;
      j++;
    } else if (lcs[(i + 1) * width + j] >= lcs[i * width + j + 1]) {
      removed.push(i++);
    } else {
      added.push(j++);
    }
  }
  while (i < n) {
    removed.push(i++);
  }
  while (j < m) {
    added.push(j++);
  }
  flush();

  return {
    left: a.map((text, index) => ({ text, kind: leftKinds[index] })),
    right: b.map((text, index) => ({ text, kind: rightKinds[index] })),
  };
}
