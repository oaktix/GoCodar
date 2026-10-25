import fs from 'fs';
import path from 'path';

/**
 * The six canonical memory files that live inside a repository's `.agent/` directory.
 * Each file has a well-defined purpose and is loaded selectively by the context engine.
 */
export const MEMORY_FILES = [
  'MEMORY.md',
  'REQUIREMENTS.md',
  'ARCHITECTURE.md',
  'DECISIONS.md',
  'CONVENTIONS.md',
  'TASKS.md',
] as const;

export type MemoryFileName = (typeof MEMORY_FILES)[number];

export interface MemoryFile {
  name: MemoryFileName;
  content: string;
  exists: boolean;
  /** Absolute path on disk */
  path: string;
}

export interface ProjectMemory {
  files: MemoryFile[];
  /** Parsed summary string for each file that exists */
  summary: Partial<Record<MemoryFileName, string>>;
}

/** Returns the absolute `.agent/` directory for a workspace. */
function agentDir(workspacePath: string): string {
  return path.join(path.resolve(workspacePath), '.agent');
}

/** Guard: resolved path must still be inside the `.agent/` directory. */
function guardAgentPath(agentPath: string, filePath: string): boolean {
  return path.resolve(filePath).startsWith(path.resolve(agentPath));
}

// ─── Reader ──────────────────────────────────────────────────────────────────

/**
 * Reads all `.agent/` memory files for a given workspace.
 * Missing files are returned with `exists: false` and empty content so callers
 * can decide whether to create them.
 */
export function readProjectMemory(workspacePath: string): ProjectMemory {
  const dir = agentDir(workspacePath);

  const files: MemoryFile[] = MEMORY_FILES.map((name) => {
    const filePath = path.join(dir, name);
    if (!guardAgentPath(dir, filePath)) {
      return { name, content: '', exists: false, path: filePath };
    }
    if (!fs.existsSync(filePath)) {
      return { name, content: '', exists: false, path: filePath };
    }
    const content = fs.readFileSync(filePath, 'utf8');
    return { name, content, exists: true, path: filePath };
  });

  // Build a quick summary (first 500 chars) for each existing file
  const summary: Partial<Record<MemoryFileName, string>> = {};
  for (const f of files) {
    if (f.exists && f.content.trim()) {
      summary[f.name] = f.content.slice(0, 500);
    }
  }

  return { files, summary };
}

/**
 * Reads a single named memory file.
 * Returns null if the file does not exist.
 */
export function readMemoryFile(workspacePath: string, name: MemoryFileName): MemoryFile | null {
  const dir = agentDir(workspacePath);
  const filePath = path.join(dir, name);
  if (!guardAgentPath(dir, filePath) || !fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, 'utf8');
  return { name, content, exists: true, path: filePath };
}

/**
 * Builds a compact memory context string suitable for injecting into an AI
 * system prompt. Loads only files that actually contain content.
 *
 * Format:
 *   ## REQUIREMENTS
 *   <content>
 *   ## ARCHITECTURE
 *   <content>
 *   ...
 */
export function buildMemoryContext(workspacePath: string): string {
  const memory = readProjectMemory(workspacePath);
  const sections: string[] = [];

  for (const file of memory.files) {
    if (file.exists && file.content.trim()) {
      const sectionName = file.name.replace('.md', '');
      sections.push(`## ${sectionName}\n${file.content.trim()}`);
    }
  }

  if (sections.length === 0) {
    return '(No project memory files found. Consider initialising .agent/ directory.)';
  }

  return sections.join('\n\n---\n\n');
}

/**
 * Reads memory files directly from a remote GitHub repository branch using the GitHub REST API.
 * This enables full persistent memory in serverless environments without cloning.
 */
export async function buildRemoteMemoryContext(
  repo: string,
  branch: string,
  token?: string
): Promise<string> {
  if (!repo) return '';
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const sections: string[] = [];

  for (const name of MEMORY_FILES) {
    try {
      const cleanPath = `.agent/${name}`;
      const res = await fetch(
        `https://api.github.com/repos/${repo}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`,
        { headers }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (!data.content) continue;
      const b64 = data.content.replace(/\s/g, '');
      const binary = atob(b64);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const content = new TextDecoder('utf-8').decode(bytes).trim();
      if (content) {
        sections.push(`### .agent/${name}\n${content}`);
      }
    } catch {}
  }

  if (sections.length === 0) {
    return '(No repository memory found in .agent/. The agent will operate with clean context and record key decisions.)';
  }

  return `## REPOSITORY MEMORY (.agent/)\n${sections.join('\n\n')}`;
}
