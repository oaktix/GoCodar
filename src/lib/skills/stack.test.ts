import test from 'node:test';
import assert from 'node:assert/strict';
import { detectStacks, stackPersonaId, STACK_IDS } from './stack';

test('empty list yields no stacks', () => {
  assert.deepEqual(detectStacks([]), []);
});

test('plain JS/TS project yields no stacks', () => {
  assert.deepEqual(detectStacks(['package.json', 'src/app/page.tsx']), []);
});

test('go.mod detects go', () => {
  assert.deepEqual(detectStacks(['go.mod']), ['go']);
});

test('pyproject.toml and a .py file in src/ detect python once', () => {
  assert.deepEqual(detectStacks(['pyproject.toml', 'src/x.py']), ['python']);
});

test('Cargo.toml detects rust', () => {
  assert.deepEqual(detectStacks(['Cargo.toml']), ['rust']);
});

test('ignored folders (skills/, node_modules/, etc.) are skipped', () => {
  assert.deepEqual(detectStacks(['skills/foo/bar.py', 'src/app.ts']), []);
  assert.deepEqual(detectStacks(['node_modules/x/setup.py', '.next/a.go']), []);
  assert.deepEqual(detectStacks(['Agent Building Skills/q/b.rs']), []);
  assert.deepEqual(detectStacks(['vendor/lib/x.go', 'dist/y.rs']), []);
});

test('backslash paths are normalized', () => {
  assert.deepEqual(detectStacks(['services\\api\\main.py']), ['python']);
  assert.deepEqual(detectStacks(['skills\\foo\\main.py']), []);
});

test('basename matching is case-insensitive', () => {
  assert.deepEqual(detectStacks(['CARGO.TOML']), ['rust']);
  assert.deepEqual(detectStacks(['Requirements.txt']), ['python']);
});

test('mixed stacks return stable python, go, rust order and are deduplicated', () => {
  assert.deepEqual(
    detectStacks(['Cargo.toml', 'src/lib.rs', 'go.sum', 'cmd/main.go', 'app.py', 'app.py']),
    ['python', 'go', 'rust'],
  );
  assert.deepEqual(detectStacks(['Cargo.lock', 'go.mod', 'poetry.lock']), ['python', 'go', 'rust']);
});

test('stackPersonaId and STACK_IDS are consistent', () => {
  assert.deepEqual([...STACK_IDS], ['stack-python', 'stack-go', 'stack-rust']);
  assert.equal(stackPersonaId('python'), 'stack-python');
  assert.equal(stackPersonaId('go'), 'stack-go');
  assert.equal(stackPersonaId('rust'), 'stack-rust');
});
