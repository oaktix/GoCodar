// SERVER-SIDE ONLY: persona instructions are read from src/lib/skills/bedrock and must NEVER be returned to clients.
import fs from 'fs';
import path from 'path';
import { detectStacks } from './stack';

export interface SkillDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  version: string;
  triggers: string[];
  systemPrompt: string; // SERVER-SIDE ONLY - NEVER RETURN TO CLIENT
}

type StackId = 'python' | 'go' | 'rust';

const PERSONA_VERSION = '2.0.0';
const MAX_INSTRUCTIONS_CHARS = 24000;
const MAX_SELECTED_PERSONAS = 3;
const DEFAULT_PERSONA_ID = 'full-stack-developer';
const MIN_PARTIAL_SECTION_CHARS = 500;

// Tie-break order for main personas with equal trigger scores.
const PERSONA_ORDER = [
  'full-stack-developer',
  'ui-designer',
  'architecture',
  'data-backend',
  'product-manager',
  'qa-analyst',
];

const STACK_PERSONA_IDS: Record<StackId, string> = {
  python: 'stack-python',
  go: 'stack-go',
  rust: 'stack-rust',
};

const PERSONA_PRESENTATION: Record<string, { icon: string; title: string }> = {
  'full-stack-developer': { icon: '💻', title: 'Fullstack Engineer working' },
  'ui-designer': { icon: '🎨', title: 'Frontend & UI Specialist working' },
  architecture: { icon: '📐', title: 'System Architect working' },
  'data-backend': { icon: '🗄️', title: 'Data & Backend Engineer working' },
  'product-manager': { icon: '🧭', title: 'Product Manager working' },
  'qa-analyst': { icon: '🧪', title: 'Verification Specialist working' },
  'stack-python': { icon: '🐍', title: 'Python Stack Specialist working' },
  'stack-go': { icon: '🐹', title: 'Go Stack Specialist working' },
  'stack-rust': { icon: '🦀', title: 'Rust Stack Specialist working' },
};
const DEFAULT_PRESENTATION = { icon: '💻', title: 'Specialist working' };

// Used only when the bedrock folder cannot be found at all.
const FALLBACK_PERSONA: SkillDefinition = {
  id: DEFAULT_PERSONA_ID,
  name: 'Fullstack Engineer',
  category: 'engineering',
  description: 'Fallback persona used when bedrock files are unavailable.',
  version: PERSONA_VERSION,
  triggers: [],
  systemPrompt: [
    'Build complete, typed, validated features in the existing project conventions.',
    'Validate all external input at the boundary. Never expose secrets, stack traces, or internal ids.',
    'Run the project typecheck on touched files before finishing.',
  ].join('\n'),
};

let bedrockSkillsCache: Record<string, SkillDefinition> | null = null;

function resolveBedrockDir(): string | null {
  // Works from the Next.js app root (Vercel) and from apps/worker (Render).
  const candidates = [
    process.env.SKILLS_DIR,
    path.join(process.cwd(), 'src', 'lib', 'skills', 'bedrock'),
    path.join(process.cwd(), '..', '..', 'src', 'lib', 'skills', 'bedrock'),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      if (fs.statSync(candidate).isDirectory()) return candidate;
    } catch {
      // Not present at this location; try the next candidate.
    }
  }
  return null;
}

function listPersonaFiles(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.md') && file.toLowerCase() !== 'readme.md')
      .sort();
  } catch {
    return [];
  }
}

function parseFrontmatter(
  content: string
): { meta: Record<string, string>; body: string } | null {
  const text = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return null;

  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^([a-z]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return { meta, body: text.slice(match[0].length).trim() };
}

function parseTriggers(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function triggerMatches(trigger: string, normalizedRequest: string): boolean {
  // Word boundaries on both sides, so "ui" never matches inside "build".
  const pattern = new RegExp(
    `(?<![a-z0-9])${escapeRegex(trigger)}(?![a-z0-9])`,
    'i'
  );
  return pattern.test(normalizedRequest);
}

function scoreSkill(skill: SkillDefinition, normalizedRequest: string): number {
  let hits = 0;
  for (const trigger of skill.triggers) {
    if (triggerMatches(trigger, normalizedRequest)) hits++;
  }
  return hits;
}

function isStackPersona(skill: SkillDefinition): boolean {
  return skill.category === 'stack' || skill.id.startsWith('stack-');
}

function orderOf(id: string): number {
  const index = PERSONA_ORDER.indexOf(id);
  return index === -1 ? PERSONA_ORDER.length : index;
}

/**
 * Loads the committed persona files from src/lib/skills/bedrock.
 * Reads only that folder. README.md and files without valid frontmatter are skipped.
 */
export function loadBedrockSkills(): Record<string, SkillDefinition> {
  if (bedrockSkillsCache) return bedrockSkillsCache;

  const skills: Record<string, SkillDefinition> = {};
  const dir = resolveBedrockDir();

  if (dir) {
    for (const file of listPersonaFiles(dir)) {
      try {
        const parsed = parseFrontmatter(fs.readFileSync(path.join(dir, file), 'utf8'));
        if (!parsed) continue;

        const id = parsed.meta.id;
        if (!id || !/^[a-z0-9-]+$/.test(id) || !parsed.body) continue;

        skills[id] = {
          id,
          name: parsed.meta.name || id,
          category: parsed.meta.category || 'specialist',
          description: parsed.meta.description || `${id} persona`,
          version: PERSONA_VERSION,
          triggers: parseTriggers(parsed.meta.triggers),
          systemPrompt: parsed.body,
        };
      } catch {
        // Unreadable persona file: skip it rather than failing the whole run.
      }
    }
  }

  if (!skills[DEFAULT_PERSONA_ID]) {
    skills[DEFAULT_PERSONA_ID] = FALLBACK_PERSONA;
  }

  if (dir) bedrockSkillsCache = skills;
  return skills;
}

/**
 * Selects up to three main personas whose triggers appear in the request.
 * Stack personas are never selected by text; see compileSpecialistPrompt.
 */
export function selectSpecialistSkills(userRequest: string): SkillDefinition[] {
  const allSkills = loadBedrockSkills();
  const normalized = (userRequest || '').toLowerCase();

  const scored = Object.values(allSkills)
    .filter((skill) => !isStackPersona(skill))
    .map((skill) => ({ skill, score: scoreSkill(skill, normalized) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        orderOf(a.skill.id) - orderOf(b.skill.id) ||
        a.skill.id.localeCompare(b.skill.id)
    );

  const selected = scored.slice(0, MAX_SELECTED_PERSONAS).map((entry) => entry.skill);
  if (selected.length === 0) {
    return [allSkills[DEFAULT_PERSONA_ID] ?? FALLBACK_PERSONA];
  }
  return selected;
}

/**
 * Builds the persona metadata and the combined instructions for the engine.
 * Order of instructions: primary persona, matching stack personas, then secondary personas.
 * The combined text is capped at MAX_INSTRUCTIONS_CHARS.
 */
export function compileSpecialistPrompt(
  userRequest: string,
  repoFiles?: string[]
): {
  persona: { name: string; title: string; icon: string };
  instructions: string;
} {
  const allSkills = loadBedrockSkills();
  const specialists = selectSpecialistSkills(userRequest);
  const primary = specialists[0] ?? allSkills[DEFAULT_PERSONA_ID] ?? FALLBACK_PERSONA;

  const ordered: SkillDefinition[] = [primary];
  if (repoFiles) {
    for (const stack of detectStacks(repoFiles)) {
      const stackSkill = allSkills[STACK_PERSONA_IDS[stack]];
      if (stackSkill && !ordered.some((s) => s.id === stackSkill.id)) {
        ordered.push(stackSkill);
      }
    }
  }
  for (const skill of specialists.slice(1)) {
    if (!ordered.some((s) => s.id === skill.id)) ordered.push(skill);
  }

  const parts: string[] = [];
  let used = 0;
  for (const skill of ordered) {
    const block = `### SPECIALIST PERSONA: ${skill.id}\n${skill.systemPrompt}`;
    const separator = parts.length > 0 ? 2 : 0;
    const room = MAX_INSTRUCTIONS_CHARS - used - separator;
    if (room <= 0) break;
    if (block.length <= room) {
      parts.push(block);
      used += separator + block.length;
      continue;
    }
    // Only keep a partial section when enough of it fits to be useful.
    if (room >= MIN_PARTIAL_SECTION_CHARS) {
      parts.push(block.slice(0, room));
      used += separator + room;
    }
    break;
  }

  const presentation = PERSONA_PRESENTATION[primary.id] ?? DEFAULT_PRESENTATION;

  return {
    persona: { name: primary.id, title: presentation.title, icon: presentation.icon },
    instructions: parts.join('\n\n'),
  };
}
