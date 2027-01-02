/**
 * Line-level diff for previewing edits before they are committed. Pure and dependency-free.
 * Uses common prefix/suffix trimming, then an LCS table over the middle. Very large inputs are
 * reported as `tooLarge` instead of allocating a huge table.
 */

export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
}

export interface LineDiff {
  lines: DiffLine[];
  additions: number;
  deletions: number;
  tooLarge: boolean;
}

const MAX_CELLS = 4_000_000;

export function lineDiff(before: string, after: string): LineDiff {
  if (before === after) {
    return { lines: before === '' ? [] : before.split('\n').map((text) => ({ type: 'same' as const, text })), additions: 0, deletions: 0, tooLarge: false };
  }

  const a = before.split('\n');
  const b = after.split('\n');

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  if (midA.length * midB.length > MAX_CELLS) {
    return { lines: [], additions: 0, deletions: 0, tooLarge: true };
  }

  // LCS lengths for suffixes: table[i][j] = LCS of midA[i..] and midB[j..]
  const n = midA.length;
  const m = midB.length;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] =
        midA[i] === midB[j]
          ? table[(i + 1) * width + (j + 1)] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + (j + 1)]);
    }
  }

  const lines: DiffLine[] = [];
  for (let k = 0; k < start; k++) lines.push({ type: 'same', text: a[k] });

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (midA[i] === midB[j]) {
      lines.push({ type: 'same', text: midA[i] });
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + (j + 1)]) {
      lines.push({ type: 'del', text: midA[i] });
      i++;
    } else {
      lines.push({ type: 'add', text: midB[j] });
      j++;
    }
  }
  while (i < n) lines.push({ type: 'del', text: midA[i++] });
  while (j < m) lines.push({ type: 'add', text: midB[j++] });

  for (let k = endA; k < a.length; k++) lines.push({ type: 'same', text: a[k] });

  let additions = 0;
  let deletions = 0;
  for (const line of lines) {
    if (line.type === 'add') additions++;
    else if (line.type === 'del') deletions++;
  }
  return { lines, additions, deletions, tooLarge: false };
}
