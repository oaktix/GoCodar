import fs from 'fs';
import path from 'path';
import { MEMORY_FILES, MemoryFileName } from './reader';
import { assertNoSecrets } from '../security/scanner';

export interface WriteMemoryOptions {
  /** If true, the new content is appended after existing content. Default: replace. */
  append?: boolean;
  /** Add a timestamp header before appended content. Default: true when append=true. */
  timestampAppend?: boolean;
}

export interface WriteMemoryResult {
  success: boolean;
  filePath: string;
  error?: string;
}

/** Returns the absolute `.agent/` directory. */
function agentDir(workspacePath: string): string {
  return path.join(path.resolve(workspacePath), '.agent');
}

function guardAgentPath(dir: string, filePath: string): boolean {
  return path.resolve(filePath).startsWith(path.resolve(dir));
}

function isValidMemoryFile(name: string): name is MemoryFileName {
  return (MEMORY_FILES as readonly string[]).includes(name);
}

/**
 * Writes or appends to a specific `.agent/` memory file.
 *
 * SECURITY GATES (both must pass before any write):
 *  1. Secret scanner — rejects content containing credentials, API keys, tokens.
 *  2. Path guard — rejects writes outside `.agent/` directory.
 *
 * PRD § 21 — only genuinely useful long-term information should be persisted.
 * The caller is responsible for the relevance filter; this module enforces safety.
 */
export function writeMemoryFile(
  workspacePath: string,
  name: string,
  content: string,
  opts: WriteMemoryOptions = {},
): WriteMemoryResult {
  const dir = agentDir(workspacePath);
  const filePath = path.join(dir, name);

  // ── Validate filename ──────────────────────────────────────────────────────
  if (!isValidMemoryFile(name)) {
    return {
      success: false,
      filePath,
      error: `Unknown memory file "${name}". Allowed: ${MEMORY_FILES.join(', ')}`,
    };
  }

  // ── Path guard ─────────────────────────────────────────────────────────────
  if (!guardAgentPath(dir, filePath)) {
    return {
      success: false,
      filePath,
      error: 'Write rejected: resolved path escapes .agent/ directory.',
    };
  }

  // ── Secret scan ────────────────────────────────────────────────────────────
  try {
    assertNoSecrets(content, `memory file ${name}`);
  } catch (scanErr: any) {
    return {
      success: false,
      filePath,
      error: scanErr.message,
    };
  }

  // ── Ensure .agent/ directory exists ───────────────────────────────────────
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (mkErr: any) {
    return { success: false, filePath, error: `Failed to create .agent/ directory: ${mkErr.message}` };
  }

  // ── Write ──────────────────────────────────────────────────────────────────
  try {
    if (opts.append && fs.existsSync(filePath)) {
      const existing = fs.readFileSync(filePath, 'utf8');
      const timestamp =
        opts.timestampAppend !== false
          ? `\n\n<!-- [${new Date().toISOString()}] -->\n`
          : '\n\n';
      fs.writeFileSync(filePath, existing + timestamp + content, 'utf8');
    } else {
      fs.writeFileSync(filePath, content, 'utf8');
    }
    return { success: true, filePath };
  } catch (writeErr: any) {
    return { success: false, filePath, error: writeErr.message };
  }
}

/**
 * Initialises all standard memory files with blank templates if they do not
 * already exist. Call this when a user creates a new workspace.
 */
export function initMemoryFiles(workspacePath: string): void {
  const dir = agentDir(workspacePath);
  fs.mkdirSync(dir, { recursive: true });

  const templates: Record<MemoryFileName, string> = {
    'MEMORY.md': `# Memory\n\nLong-term project knowledge, key decisions, and important facts.\n`,
    'REQUIREMENTS.md': `# Requirements\n\nProduct requirements and user expectations.\n`,
    'ARCHITECTURE.md': `# Architecture\n\nTechnical architecture, component relationships, and data flow.\n`,
    'DECISIONS.md': `# Decisions\n\nImportant decisions and their rationale.\n`,
    'CONVENTIONS.md': `# Conventions\n\nCoding, UI, and project conventions.\n`,
    'TASKS.md': `# Tasks\n\nCurrent and future work items.\n`,
  };

  for (const [name, template] of Object.entries(templates) as [MemoryFileName, string][]) {
    const filePath = path.join(dir, name);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, template, 'utf8');
    }
  }
}
