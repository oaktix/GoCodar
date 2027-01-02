import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { compileSpecialistPrompt, loadBedrockSkills, selectSpecialistSkills } from './registry';

const BEDROCK_DIR = path.join(process.cwd(), 'src', 'lib', 'skills', 'bedrock');
const MAX_PERSONA_BYTES = 12000;
const MAX_INSTRUCTIONS_CHARS = 24000;
const REQUIRED_HEADINGS = ['## Rules', '## Output', '## Never', '## Sources'];
const FRONTMATTER_KEYS = ['id', 'name', 'category', 'description', 'triggers'];

const MAIN_PERSONA_FILES: Record<string, string> = {
  'full-stack-developer': 'full-stack-developer.md',
  'ui-designer': 'ui-designer.md',
  architecture: 'architecture.md',
  'data-backend': 'data-backend.md',
  'product-manager': 'product-manager.md',
  'qa-analyst': 'qa-analyst.md',
};

const STACK_PERSONA_FILES: Record<string, string> = {
  'stack-python': 'stack-python.md',
  'stack-go': 'stack-go.md',
  'stack-rust': 'stack-rust.md',
};

const ALL_PERSONA_FILES: Record<string, string> = { ...MAIN_PERSONA_FILES, ...STACK_PERSONA_FILES };

function readPersona(file: string): string {
  return fs.readFileSync(path.join(BEDROCK_DIR, file), 'utf8');
}

function parseFrontmatter(text: string): Record<string, string> {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  assert.ok(match, 'file must start with a frontmatter block');
  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^([a-z]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return meta;
}

test('every expected persona file exists with the matching frontmatter id', () => {
  for (const [id, file] of Object.entries(ALL_PERSONA_FILES)) {
    const fullPath = path.join(BEDROCK_DIR, file);
    assert.ok(fs.existsSync(fullPath), `missing persona file ${file}`);
    const meta = parseFrontmatter(readPersona(file));
    assert.equal(meta.id, id, `frontmatter id mismatch in ${file}`);
  }
});

test('each persona file is within the byte budget and has the required headings', () => {
  for (const file of Object.values(ALL_PERSONA_FILES)) {
    const text = readPersona(file);
    const bytes = Buffer.byteLength(text, 'utf8');
    assert.ok(bytes <= MAX_PERSONA_BYTES, `${file} is ${bytes} bytes, over ${MAX_PERSONA_BYTES}`);
    for (const heading of REQUIRED_HEADINGS) {
      assert.ok(text.includes(`\n${heading}\n`), `${file} is missing heading "${heading}"`);
    }
  }
});

test('stack persona files stay under 4 KB', () => {
  for (const file of Object.values(STACK_PERSONA_FILES)) {
    const bytes = Buffer.byteLength(readPersona(file), 'utf8');
    assert.ok(bytes < 4096, `${file} is ${bytes} bytes, over 4096`);
  }
});

test('frontmatter has exactly the required keys', () => {
  for (const file of Object.values(ALL_PERSONA_FILES)) {
    const meta = parseFrontmatter(readPersona(file));
    assert.deepEqual(Object.keys(meta).sort(), [...FRONTMATTER_KEYS].sort(), `keys in ${file}`);
    for (const key of FRONTMATTER_KEYS) {
      assert.ok(meta[key] && meta[key].length > 0, `${file} has empty "${key}"`);
    }
  }
});

test('loadBedrockSkills returns all six main personas and the three stack personas', () => {
  const skills = loadBedrockSkills();
  for (const id of [...Object.keys(MAIN_PERSONA_FILES), ...Object.keys(STACK_PERSONA_FILES)]) {
    assert.ok(skills[id], `expected persona ${id} to be loaded`);
    assert.ok(skills[id].systemPrompt.length > 0, `persona ${id} has an empty body`);
  }
  assert.equal(skills['stack-go'].category, 'stack');
});

test('a landing page redesign with GSAP animations selects ui-designer as primary', () => {
  const result = compileSpecialistPrompt('redesign the landing page with gsap animations');
  assert.equal(result.persona.name, 'ui-designer');
  assert.equal(result.persona.icon, '🎨');
});

test('a postgres migration request selects data-backend', () => {
  const result = compileSpecialistPrompt('add a postgres migration for a new table');
  assert.equal(result.persona.name, 'data-backend');
});

test('an empty or unrelated request falls back to full-stack-developer', () => {
  assert.equal(compileSpecialistPrompt('').persona.name, 'full-stack-developer');
  assert.equal(compileSpecialistPrompt('what is the weather like today').persona.name, 'full-stack-developer');
  assert.deepEqual(
    selectSpecialistSkills('what is the weather like today').map((s) => s.id),
    ['full-stack-developer']
  );
});

test('trigger matching uses word boundaries, so "ui" does not match "build"', () => {
  const ids = selectSpecialistSkills('build the service').map((s) => s.id);
  assert.ok(!ids.includes('ui-designer'), `unexpected ui-designer in ${ids.join(', ')}`);
});

test('repo files containing go.mod append the stack-go persona text', () => {
  const result = compileSpecialistPrompt('fix the worker loop', ['go.mod', 'cmd/main.go']);
  assert.ok(
    result.instructions.includes('### SPECIALIST PERSONA: stack-go'),
    'expected stack-go section in instructions'
  );
  const goBody = parseBody(readPersona('stack-go.md'));
  assert.ok(result.instructions.includes(goBody.slice(0, 80)), 'expected stack-go body text');
});

test('without repo files no stack persona is appended', () => {
  const result = compileSpecialistPrompt('fix the worker loop');
  assert.ok(!result.instructions.includes('stack-go'));
});

test('combined instructions never exceed 24000 characters', () => {
  const heavy =
    'redesign the landing page with gsap animations, add a postgres migration and api endpoint, ' +
    'write the product spec with acceptance criteria, design the system architecture and microservices, ' +
    'write playwright tests and a security review';
  const repoFiles = ['go.mod', 'Cargo.toml', 'pyproject.toml', 'main.go'];
  const result = compileSpecialistPrompt(heavy, repoFiles);
  assert.ok(
    result.instructions.length <= MAX_INSTRUCTIONS_CHARS,
    `instructions are ${result.instructions.length} chars`
  );
});

test('no persona file contains an em dash or a secret-like token', () => {
  const secretPattern = /(sk-[a-z0-9]{10,}|ghp_[A-Za-z0-9]{10,})/;
  const files = fs.readdirSync(BEDROCK_DIR).filter((f) => f.endsWith('.md'));
  assert.ok(files.length >= 10, 'expected the persona files and README in the bedrock folder');
  for (const file of files) {
    const text = readPersona(file);
    assert.ok(!text.includes('\u2014'), `${file} contains an em dash`);
    assert.ok(!secretPattern.test(text), `${file} matches a secret-like pattern`);
  }
});

function parseBody(text: string): string {
  return text.replace(/^---\n[\s\S]*?\n---\n?/, '').trim();
}
