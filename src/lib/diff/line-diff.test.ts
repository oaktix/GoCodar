import test from 'node:test';
import assert from 'node:assert/strict';
import { lineDiff } from './line-diff';

test('identical text has no additions or deletions', () => {
  const d = lineDiff('a\nb', 'a\nb');
  assert.equal(d.additions, 0);
  assert.equal(d.deletions, 0);
  assert.equal(d.tooLarge, false);
});

test('empty to empty produces no lines', () => {
  assert.deepEqual(lineDiff('', '').lines, []);
});

test('single inserted line is reported as an addition', () => {
  const d = lineDiff('a\nc', 'a\nb\nc');
  assert.equal(d.additions, 1);
  assert.equal(d.deletions, 0);
  assert.deepEqual(d.lines.map((l) => l.type), ['same', 'add', 'same']);
  assert.equal(d.lines[1].text, 'b');
});

test('replaced line shows a deletion and an addition', () => {
  const d = lineDiff('one\ntwo\nthree', 'one\n2\nthree');
  assert.equal(d.additions, 1);
  assert.equal(d.deletions, 1);
  assert.ok(d.lines.some((l) => l.type === 'del' && l.text === 'two'));
  assert.ok(d.lines.some((l) => l.type === 'add' && l.text === '2'));
});

test('reconstructing the after text from the diff gives back the edited file', () => {
  const before = 'x\ny\nz\nw';
  const after = 'x\nY\nz\nq\nw';
  const d = lineDiff(before, after);
  const rebuilt = d.lines.filter((l) => l.type !== 'del').map((l) => l.text).join('\n');
  assert.equal(rebuilt, after);
  const original = d.lines.filter((l) => l.type !== 'add').map((l) => l.text).join('\n');
  assert.equal(original, before);
});

test('very large inputs are flagged instead of computed', () => {
  const big = Array.from({ length: 3000 }, (_, i) => `a${i}`).join('\n');
  const bigger = Array.from({ length: 3000 }, (_, i) => `b${i}`).join('\n');
  assert.equal(lineDiff(big, bigger).tooLarge, true);
});
