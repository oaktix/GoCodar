import fs from 'fs';
import path from 'path';

export interface SkillDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  version: string;
  triggers: string[];
  systemPrompt: string; // SERVER-SIDE ONLY - NEVER RETURN TO CLIENT
}

const STATIC_BEDROCK_SKILLS: Record<string, SkillDefinition> = {
  'full-stack-developer': {
    id: 'full-stack-developer',
    name: 'Full-Stack Developer Specialist',
    category: 'engineering',
    description: 'Next.js App Router, TypeScript strict mode, API routes, and fullstack implementation standards.',
    version: '1.0.0',
    triggers: ['code', 'build', 'api', 'component', 'function', 'page', 'backend', 'frontend', 'react', 'nextjs', 'typescript', 'implement', 'feature', 'fullstack'],
    systemPrompt: `### SPECIALIST SKILL: Full-Stack Developer
- Next.js App Router: Use app/ directory. Server Components by default. Add 'use client' only at interactive leaf boundaries.
- TypeScript Pro: Strict typing, explicit interfaces, no any. Never omit required imports.
- API Design: Structured error handling, status codes, input validation, clean REST conventions.
- Completeness: Always write complete, drop-in replacement files with zero placeholders.`,
  },
  'ui-designer': {
    id: 'ui-designer',
    name: 'UI & Design Specialist',
    category: 'design',
    description: 'Modern aesthetic standards, Tailwind styling, responsive mobile layouts, and glassmorphism.',
    version: '1.0.0',
    triggers: ['css', 'ui', 'style', 'component', 'button', 'layout', 'theme', 'color', 'dark mode', 'design', 'tailwind', 'animation'],
    systemPrompt: `### SPECIALIST SKILL: UI/UX & Frontend Specialist
- Visual Polish: Modern typography, curated harmonious color palettes, subtle glassmorphism and borders.
- Responsive First: Mobile-first layout with smooth desktop adaptation. No horizontal overflow.
- Interaction States: Hover, focus-visible, active, and loading indicators on all interactive elements.`,
  },
  'architecture': {
    id: 'architecture',
    name: 'System Architect',
    category: 'architecture',
    description: 'System design, database schemas, decoupled modules, and API resilience.',
    version: '1.0.0',
    triggers: ['plan', 'architecture', 'design', 'database', 'schema', 'system', 'migration', 'sql', 'supabase', 'model'],
    systemPrompt: `### SPECIALIST SKILL: System Architect
- Decoupled Boundaries: Clean separation of concerns between storage, business logic, and presentation.
- Data Integrity: Explicit primary/foreign keys, migrations, parameterized queries, and safe indexing.
- Resilience: Idempotent operations, graceful degradation, and structured failure handling.`,
  },
};

let bedrockSkillsCache: Record<string, SkillDefinition> | null = null;

export function loadBedrockSkills(): Record<string, SkillDefinition> {
  if (bedrockSkillsCache && Object.keys(bedrockSkillsCache).length > 0) return bedrockSkillsCache;

  const skills: Record<string, SkillDefinition> = { ...STATIC_BEDROCK_SKILLS };
  // Works from the Next.js app root (Vercel) and from apps/worker (Render). Falls back to built-in skills.
  const bedrockPath = [
    process.env.SKILLS_DIR,
    path.join(process.cwd(), 'src', 'lib', 'skills', 'bedrock'),
    path.join(process.cwd(), '..', '..', 'src', 'lib', 'skills', 'bedrock'),
  ]
    .filter((p): p is string => Boolean(p))
    .find((p) => fs.existsSync(p));

  try {
    if (bedrockPath) {
      const files = fs.readdirSync(bedrockPath).filter(f => f.endsWith('.md') && f !== 'README.md');

      for (const file of files) {
        try {
          const fullPath = path.join(bedrockPath, file);
          const content = fs.readFileSync(fullPath, 'utf8');

          const idMatch = content.match(/^id:\s*(.+)$/m);
          const nameMatch = content.match(/^name:\s*(.+)$/m);
          const categoryMatch = content.match(/^category:\s*(.+)$/m);
          const descMatch = content.match(/^description:\s*(.+)$/m);
          const triggersMatch = content.match(/^triggers:\s*(.+)$/m);

          const id = idMatch ? idMatch[1].trim() : path.basename(file, '.md');
          const name = nameMatch ? nameMatch[1].trim() : id;
          const category = categoryMatch ? categoryMatch[1].trim() : 'specialist';
          const description = descMatch ? descMatch[1].trim() : `${name} specialist skill`;

          let triggers: string[] = [id.toLowerCase()];
          if (triggersMatch) {
            triggers = triggersMatch[1].split(',').map(t => t.trim().toLowerCase());
          }

          const body = content.replace(/^---[\s\S]*?---/, '').trim();

          skills[id] = {
            id,
            name,
            category,
            description,
            version: '1.0.0',
            triggers,
            systemPrompt: body,
          };
        } catch {}
      }
    }
  } catch {}

  bedrockSkillsCache = skills;
  return skills;
}

export function selectSpecialistSkills(userRequest: string): SkillDefinition[] {
  const allSkills = loadBedrockSkills();
  const normalized = userRequest.toLowerCase();
  const selected: SkillDefinition[] = [];

  for (const skill of Object.values(allSkills)) {
    if (skill.triggers.some(trigger => normalized.includes(trigger))) {
      selected.push(skill);
    }
  }

  // Default fallback to Full-Stack Developer & UI Engineer if none match
  if (selected.length === 0) {
    if (allSkills['full-stack-developer']) selected.push(allSkills['full-stack-developer']);
    if (allSkills['ui-designer']) selected.push(allSkills['ui-designer']);
  }

  return selected;
}

export function compileSpecialistPrompt(userRequest: string): {
  persona: { name: string; title: string; icon: string };
  instructions: string;
} {
  const specialists = selectSpecialistSkills(userRequest);
  const primary = specialists[0] || STATIC_BEDROCK_SKILLS['full-stack-developer'];

  let icon = '💻';
  let title = 'Fullstack Engineer working';
  if (primary.id === 'ui-designer' || primary.category === 'design') {
    icon = '🎨';
    title = 'Frontend & UI Specialist working';
  } else if (primary.id === 'architecture' || primary.category === 'architecture') {
    icon = '📐';
    title = 'System Architect working';
  } else if (primary.id === 'qa-analyst') {
    icon = '🧪';
    title = 'Verification Specialist working';
  }

  const instructions = specialists.map(s => s.systemPrompt).join('\n\n');

  return {
    persona: { name: primary.id, title, icon },
    instructions,
  };
}
