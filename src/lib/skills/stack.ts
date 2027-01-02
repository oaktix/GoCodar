export type StackId = 'python' | 'go' | 'rust';

export const STACK_IDS = ['stack-python', 'stack-go', 'stack-rust'] as const;

const STACK_ORDER: StackId[] = ['python', 'go', 'rust'];

const IGNORED_PREFIXES = [
  'node_modules/',
  '.next/',
  'skills/',
  'Agent Building Skills/',
  '.git/',
  'dist/',
  'build/',
  'vendor/',
];

const PYTHON_BASENAMES = new Set([
  'pyproject.toml',
  'requirements.txt',
  'setup.py',
  'pipfile',
  'poetry.lock',
]);

const GO_BASENAMES = new Set(['go.mod', 'go.sum']);
const RUST_BASENAMES = new Set(['cargo.toml', 'cargo.lock']);

function normalize(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '');
}

function isIgnored(path: string): boolean {
  const lower = path.toLowerCase();
  return IGNORED_PREFIXES.some((prefix) => lower.startsWith(prefix.toLowerCase()));
}

function basenameOf(path: string): string {
  const idx = path.lastIndexOf('/');
  return (idx === -1 ? path : path.slice(idx + 1)).toLowerCase();
}

export function detectStacks(paths: string[]): StackId[] {
  const found = new Set<StackId>();

  for (const raw of paths) {
    const path = normalize(raw);
    if (!path || isIgnored(path)) continue;

    const base = basenameOf(path);

    if (PYTHON_BASENAMES.has(base) || base.endsWith('.py')) found.add('python');
    if (GO_BASENAMES.has(base) || base.endsWith('.go')) found.add('go');
    if (RUST_BASENAMES.has(base) || base.endsWith('.rs')) found.add('rust');
  }

  return STACK_ORDER.filter((s) => found.has(s));
}

export function stackPersonaId(stack: StackId): string {
  return `stack-${stack}`;
}
