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

// In-memory cache for parsed bedrock skills
let bedrockSkillsCache: Record<string, SkillDefinition> | null = null;

export function loadBedrockSkills(): Record<string, SkillDefinition> {
  if (bedrockSkillsCache) return bedrockSkillsCache;

  const skills: Record<string, SkillDefinition> = {};
  const bedrockPath = path.join(process.cwd(), 'src', 'lib', 'skills', 'bedrock');

  if (fs.existsSync(bedrockPath)) {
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

        // Strip frontmatter to retrieve clean prompt body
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
      } catch {
        // Skip malformed file
      }
    }
  }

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
