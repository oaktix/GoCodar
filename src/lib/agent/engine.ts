import fs from 'fs';
import { requireUser } from '@/lib/auth/server';
import path from 'path';
import { resolveModel, isOpenAICompatible, OPENAI_COMPATIBLE_ENDPOINTS } from '@/lib/ai/defaults';
import { runCommand } from '@/lib/sandbox/runner';
import { openAiCompatParams, anthropicParams, fetchModel } from '@/lib/ai/request-params';
import { parsePlanInput, formatPlanForPrompt, type AgentPlan } from '@/lib/agent/plan';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';
import { verifyProjectBuild, tail, vrStageLabel, VerificationResult } from '@/lib/sandbox/project-verifier';
import { enqueueVerificationJob } from '@/lib/sandbox/verification-queue';
import { buildRemoteMemoryContext } from '@/lib/memory/reader';
import { compileSpecialistPrompt } from '@/lib/skills/registry';
import { notifyUser } from '@/lib/notifications/server';
import { safeLocalPath, resolveInside, localWorkspaceRoot } from '@/lib/security/paths';

/** Returns a confined local path, or null when the model asked for a path outside the workspace. */
function safeLocalPathOrNull(relative: string): string | null {
  return resolveInside(localWorkspaceRoot(), relative);
}


// ── Tool Definitions (OpenAI function calling format) ─────────────────────────

const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_plan',
      description: 'Propose the changes for a request that modifies the repository. Call it once, after you have read the files involved. The user reviews the plan, and nothing is written until they approve it.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short name for the change, e.g. "Add dark mode toggle".' },
          summary: { type: 'string', description: 'One or two sentences on what changes and why.' },
          steps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ordered, concrete implementation steps, e.g. "Update src/App.tsx to render the header".',
          },
          files: {
            type: 'array',
            items: { type: 'string' },
            description: 'Repository paths that will be created or changed.',
          },
          verification: {
            type: 'array',
            items: { type: 'string' },
            description: 'How to confirm the change works.',
          },
        },
        required: ['title', 'summary', 'steps'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the full content of a file in the repository.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path relative to repo root, e.g. src/components/Button.tsx' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List all files in a directory of the repository.',
      parameters: {
        type: 'object',
        properties: {
          directory: { type: 'string', description: 'Directory path relative to repo root. Use empty string or "/" for root.' },
        },
        required: ['directory'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_code',
      description: 'Search for a string or symbol in the repository codebase using GitHub code search.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The search query - a function name, variable, pattern, etc.' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Write or update a file in the repository. The change is staged and committed once, together with the rest of the approved plan. Use this to apply code changes.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path relative to repo root' },
          content: { type: 'string', description: 'Complete file content to write' },
          commit_message: { type: 'string', description: 'Git commit message describing the change' },
        },
        required: ['path', 'content', 'commit_message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ask_user',
      description: 'Ask the user one specific question when the request cannot be completed without their answer (for example which of two options they want). The run pauses until they reply. Do not use this for things you can find in the repository yourself.',
      parameters: {
        type: 'object',
        properties: {
          question: { type: 'string', description: 'One clear question for the user, with the options if there are any.' },
        },
        required: ['question'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create a new file in the repository that does not exist yet.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'New file path relative to repo root' },
          content: { type: 'string', description: 'Full file content' },
          commit_message: { type: 'string', description: 'Git commit message' },
        },
        required: ['path', 'content', 'commit_message'],
      },
    },
  },
];

// ── Skill Persona Detector ───────────────────────────────────────────────────

// Before approval the agent can read, ask, and propose a plan. It cannot write.
const DISCUSS_TOOL_NAMES = new Set(['read_file', 'list_files', 'search_code', 'ask_user', 'create_plan']);
// After approval the agent can read, ask, and write. It cannot create new plans.
const EXECUTE_TOOL_NAMES = new Set(['read_file', 'list_files', 'search_code', 'ask_user', 'write_file', 'create_file']);
const DISCUSS_MAX_ROUNDS = 12;

function detectSkillPersona(prompt: string, lastPath?: string): { name: string; title: string; icon: string } {
  const p = (prompt + ' ' + (lastPath || '')).toLowerCase();

  if (p.includes('css') || p.includes('ui') || p.includes('style') || p.includes('component') || p.includes('button') || p.includes('.tsx') || p.includes('.jsx') || p.includes('frontend') || p.includes('layout') || p.includes('theme')) {
    return { name: 'frontend_expert', title: 'Frontend Expert working', icon: '🎨' };
  }
  if (p.includes('api') || p.includes('route') || p.includes('server') || p.includes('endpoint') || p.includes('backend') || p.includes('node') || p.includes('express')) {
    return { name: 'backend_expert', title: 'Backend & API Engineer working', icon: '⚡' };
  }
  if (p.includes('db') || p.includes('database') || p.includes('sql') || p.includes('schema') || p.includes('migration') || p.includes('prisma') || p.includes('supabase')) {
    return { name: 'database_expert', title: 'Database & Schema Architect working', icon: '🗄️' };
  }
  if (p.includes('plan') || p.includes('architecture') || p.includes('review') || p.includes('design')) {
    return { name: 'system_architect', title: 'System Architect working', icon: '📐' };
  }

  return { name: 'fullstack_engineer', title: 'Fullstack Software Engineer working', icon: '💻' };
}

// ── GitHub helpers ─────────────────────────────────────────────────────────────

async function ghHeaders(token?: string): Promise<Record<string, string>> {
  const h: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function readFile(repo: string, filePath: string, branch: string, token?: string): Promise<string> {
  const cleanPath = filePath.replace(/^\//, '');
  if (!repo || !token) {
    const local = safeLocalPathOrNull(cleanPath);
    if (local && fs.existsSync(local)) {
      return fs.readFileSync(local, 'utf8');
    }
  }
  const headers = await ghHeaders(token);
  for (const ref of [branch, 'HEAD']) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${repo}/contents/${cleanPath}?ref=${ref}`,
        { headers }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (!data.content) continue;
      const b64 = data.content.replace(/\s/g, '');
      const binary = atob(b64);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    } catch {}
  }
  const local = safeLocalPathOrNull(cleanPath);
  if (local && fs.existsSync(local)) {
    return fs.readFileSync(local, 'utf8');
  }
  throw new Error(`File not found: ${filePath}`);
}

async function listFiles(repo: string, directory: string, branch: string, token?: string): Promise<string[]> {
  const cleanDir = directory.replace(/^\//, '').replace(/\/$/, '');
  if (!repo || !token) {
    const localDir = safeLocalPathOrNull(cleanDir);
    if (localDir && fs.existsSync(localDir)) {
      const entries = fs.readdirSync(localDir, { withFileTypes: true });
      return entries.map((f) => `${f.isDirectory() ? '[dir] ' : ''}${f.name}`);
    }
  }
  const headers = await ghHeaders(token);
  for (const ref of [branch, 'HEAD']) {
    try {
      const url = cleanDir
        ? `https://api.github.com/repos/${repo}/contents/${cleanDir}?ref=${ref}`
        : `https://api.github.com/repos/${repo}/contents?ref=${ref}`;
      const res = await fetch(url, { headers });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((f: any) => `${f.type === 'dir' ? '[dir] ' : ''}${f.path}`);
      }
    } catch {}
  }
  const localDir = safeLocalPathOrNull(cleanDir);
  if (localDir && fs.existsSync(localDir)) {
    const entries = fs.readdirSync(localDir, { withFileTypes: true });
    return entries.map((f) => `${f.isDirectory() ? '[dir] ' : ''}${f.name}`);
  }
  return [];
}

async function searchCode(repo: string, query: string, token?: string): Promise<string> {
  const headers = await ghHeaders(token);
  const q = encodeURIComponent(`${query} repo:${repo}`);
  const res = await fetch(`https://api.github.com/search/code?q=${q}&per_page=10`, { headers });
  if (!res.ok) return 'No results.';
  const data = await res.json();
  const items = (data.items || []) as Array<{ path: string; html_url: string }>;
  if (!items.length) return 'No results.';
  return items.map((i) => i.path).join('\n');
}

// ── Branch-per-run & atomic commits (GitHub Git Data API) ──────────────────────

async function getBranchHeadSha(repo: string, branch: string, token?: string): Promise<string | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`, {
    headers: await ghHeaders(token),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.object?.sha || null;
}

/**
 * Creates `agent/<stamp>` off baseBranch so the agent never touches the user's
 * branch directly. Returns the new branch name or null on failure.
 */
async function createAgentBranch(repo: string, baseBranch: string, token?: string): Promise<string | null> {
  const baseSha = await getBranchHeadSha(repo, baseBranch, token);
  if (!baseSha) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const name = `agent/r-${Date.now().toString(36)}${attempt > 0 ? `-${attempt}` : ''}`;
    const res = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
      method: 'POST',
      headers: { ...(await ghHeaders(token)), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: `refs/heads/${name}`, sha: baseSha }),
    });
    if (res.ok) return name;
    if (res.status !== 422) return null;
  }
  return null;
}

/**
 * Commits ALL staged files as ONE commit via blobs -> tree -> commit -> ref update.
 */
async function commitFilesAtomically(
  repo: string,
  branch: string,
  files: Array<{ path: string; content: string }>,
  message: string,
  token?: string
): Promise<string> {
  const headers = { ...(await ghHeaders(token)), 'Content-Type': 'application/json' };

  const headSha = await getBranchHeadSha(repo, branch, token);
  if (!headSha) throw new Error(`Cannot resolve head of branch ${branch}.`);
  const commitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits/${headSha}`, { headers });
  if (!commitRes.ok) throw new Error(`Cannot read base commit (${commitRes.status}).`);
  const baseTree = ((await commitRes.json())?.tree?.sha as string) || undefined;

  const tree: Array<{ path: string; mode: string; type: string; sha: string }> = [];
  for (const file of files) {
    const blobRes = await fetch(`https://api.github.com/repos/${repo}/git/blobs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content: file.content, encoding: 'utf-8' }),
    });
    if (!blobRes.ok) throw new Error(`Blob creation failed for ${file.path} (${blobRes.status}).`);
    tree.push({ path: file.path.replace(/^\//, ''), mode: '100644', type: 'blob', sha: (await blobRes.json()).sha });
  }

  const treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify(baseTree ? { base_tree: baseTree, tree } : { tree }),
  });
  if (!treeRes.ok) throw new Error(`Tree creation failed (${treeRes.status}): ${await treeRes.text()}`);
  const newTreeSha = (await treeRes.json()).sha;

  const newCommitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, tree: newTreeSha, parents: [headSha] }),
  });
  if (!newCommitRes.ok) throw new Error(`Commit creation failed (${newCommitRes.status}).`);
  const newCommitSha = (await newCommitRes.json()).sha;

  const refRes = await fetch(`https://api.github.com/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommitSha, force: false }),
  });
  if (!refRes.ok) throw new Error(`Ref update failed (${refRes.status}): ${await refRes.text()}`);
  return newCommitSha;
}

async function getBranchCompareSummary(
  repo: string,
  base: string,
  head: string,
  token?: string
): Promise<{ filesChanged: number; additions: number; deletions: number } | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`,
      { headers: await ghHeaders(token) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const files = (data.files || []) as Array<{ additions?: number; deletions?: number }>;
    return {
      filesChanged: files.length,
      additions: files.reduce((s, f) => s + (f.additions || 0), 0),
      deletions: files.reduce((s, f) => s + (f.deletions || 0), 0),
    };
  } catch {
    return null;
  }
}

// ── Run persistence (best-effort; never blocks or fails a run) ─────────────────

interface AgentRunLogInit {
  provider: string;
  model: string;
  mode: string;
  repo?: string;
  base_branch?: string;
  request_text?: string;
  user_id?: string;
}

type AgentRunLogPatch = Partial<{
  status: string;
  completion_summary: string;
  error_message: string;
  files_written: number;
  agent_branch: string;
  verification_status: string;
  verification_output: string;
  rounds: number;
}>;

const RUN_LOG_TABLE = 'agent_run_logs';

async function createRunLog(init: AgentRunLogInit): Promise<string | null> {
  const fallbackId = `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  recordRunInMemory(fallbackId, { ...init, status: 'running', id: fallbackId, created_at: new Date().toISOString() });
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return fallbackId;
    const { data, error } = await getPlatformAdminClient()
      .from(RUN_LOG_TABLE)
      .insert({ ...init, status: 'running' })
      .select('id')
      .single();
    if (error) throw error;
    const finalId = data?.id || fallbackId;
    recordRunInMemory(finalId, { ...init, status: 'running', id: finalId, created_at: new Date().toISOString() });
    return finalId;
  } catch (err) {
    console.warn('[RunLog] insert failed:', err);
    return fallbackId;
  }
}

async function updateRunLog(id: string | null, patch: AgentRunLogPatch): Promise<void> {
  if (!id) return;
  recordRunInMemory(id, patch);
  try {
    const { error } = await getPlatformAdminClient().from(RUN_LOG_TABLE).update(patch).eq('id', id);
    if (error) throw error;
  } catch (err) {
    console.warn('[RunLog] update failed:', err);
  }
}

async function executeTool(
  name: string,
  args: Record<string, string>,
  repo: string,
  branch: string,
  token: string | undefined,
  opts: {
    allowWrite: boolean;
    stage: (path: string, content: string) => void;
    /** Returns staged (not yet committed) content for a path, so later steps read their own edits. */
    readOverlay?: (path: string) => string | undefined;
  }
): Promise<string> {
  switch (name) {
    case 'read_file': {
      const cleanRead = String(args.path ?? '').replace(/^\//, '');
      const staged = opts.readOverlay?.(cleanRead);
      if (staged !== undefined) return staged;
      return readFile(repo, args.path, branch, token);
    }
    case 'list_files':
      const files = await listFiles(repo, args.directory || '', branch, token);
      return files.length ? files.join('\n') : 'Empty directory.';
    case 'search_code':
      return searchCode(repo, args.query, token);
    case 'write_file':
    case 'create_file': {
      if (!opts.allowWrite) {
        return 'Blocked: writes need an approved plan. Propose the change with create_plan instead.';
      }
      if (!args.path || typeof args.content !== 'string' || !args.content.trim()) {
        return 'Error: path and non-empty content are required.';
      }
      const cleanPath = args.path.replace(/^\//, '');
      opts.stage(cleanPath, args.content);
      if (!repo || !token) {
        try {
          const localPath = safeLocalPathOrNull(cleanPath);
          if (!localPath) throw new Error('Path is outside the workspace.');
          fs.mkdirSync(path.dirname(localPath), { recursive: true });
          fs.writeFileSync(localPath, args.content, 'utf8');
          return `Successfully wrote ${cleanPath} to local workspace.`;
        } catch (err: any) {
          return `Staged ${cleanPath} for commit (local fallback note: ${err.message}).`;
        }
      }
      return `Staged ${cleanPath}. Staged files are committed together, once, when the run finishes or pauses.`;
    }
    default:
      return `Unknown tool: ${name}`;
  }
}

function sseChunk(data: object): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

// ── Orchestrator protocol parsers ───────────────────────────────────────────────
// Robust cleaning: strip <think> / <reasoning> blocks and markdown bold stars from prefixes.
function cleanModelOutput(text: string): string {
  let cleaned = (text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  cleaned = cleaned.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '');
  cleaned = cleaned.replace(/\*\*(PLAN|TASK|DONE|FEEDBACK|TASKS)(?:\s*\d*)?:\*\*/gi, '$1:');
  return cleaned.trim();
}

function extractTaskList(text: string): string[] {
  const cleaned = cleanModelOutput(text);
  const jsonMatch = cleaned.match(/\[\s*"[^"]*"(?:\s*,\s*"[^"]*")*\s*\]/);
  if (jsonMatch) {
    try {
      const arr = JSON.parse(jsonMatch[0]);
      if (Array.isArray(arr)) return arr.map((t) => String(t).trim()).filter(Boolean).slice(0, 6);
    } catch {}
  }
  if (cleaned.includes('|')) {
    const parts = cleaned
      .split('|')
      .map((s) => s.trim().replace(/^[-*\d.)\s]+/, ''))
      .filter(Boolean);
    if (parts.length) return parts.slice(0, 6);
  }
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^(?:[-*]|\d+[.)]|TASK\b)/i.test(l))
    .map((l) => l.replace(/^(?:TASK\s*\d*\s*[:)>\-]\s*|[-*]\s*|\d+[.)]\s*)/i, '').trim())
    .filter(Boolean);
  if (lines.length) return lines.slice(0, 6);
  const body = cleaned.replace(/^PLAN\s*[:=]\s*/i, '').trim();
  if (body) return [body];
  return [];
}

function parseOrchestratorDecision(rawText: string): { type: 'plan' | 'task' | 'done' | 'unknown'; value?: string; tasks?: string[] } {
  const t = cleanModelOutput(rawText);
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);

  // Check the first few lines for explicit commands
  for (const line of lines.slice(0, 4)) {
    if (/^DONE\b/i.test(line) || /\bNO MORE TASKS\b/i.test(line)) {
      return { type: 'done', value: t.replace(/^[\s\S]*?DONE\s*[:=-]?\s*/i, '').trim() || 'Task completed successfully.' };
    }
    if (/^PLAN\b/i.test(line)) {
      const body = t.replace(/^[\s\S]*?PLAN\s*[:=]\s*/i, '');
      return { type: 'plan', tasks: extractTaskList(body) };
    }
    if (/^(?:NEXT\s*)?TASK\b/i.test(line)) {
      return { type: 'task', value: line.replace(/^(?:NEXT\s*)?TASK\s*\d*\s*[:)>\-=]\s*/i, '').trim() };
    }
  }

  // Fallback checks
  if (/\bDONE\b/i.test(t) && (t.includes('completed') || t.includes('finished') || t.includes('successfully committed'))) {
    return { type: 'done', value: t.replace(/^[\s\S]*?DONE\s*[:=-]?\s*/i, '').trim() };
  }

  const taskMatch = t.match(/(?:NEXT\s*)?TASK\s*\d*\s*[:)>\-]\s*([^\n]+)/i);
  if (taskMatch) return { type: 'task', value: taskMatch[1].trim() };
  const tasks = extractTaskList(t);
  if (tasks.length) return { type: 'plan', tasks };
  return { type: 'unknown', value: t };
}

// Worker replies with FEEDBACK: ... optionally followed by a TASKS: list it derived
// from the files it read. Split the two so the orchestrator can keep the task list.
function parseWorkerFeedback(rawText: string): { feedback: string; tasks: string[] } {
  const text = cleanModelOutput(rawText);
  const tasksMatch = text.match(/TASKS\s*[:=]?\s*([\s\S]+)/i);
  if (tasksMatch) {
    const feedback =
      text.slice(0, tasksMatch.index).replace(/FEEDBACK\s*[:=]\s*/i, '').trim() || 'Task completed.';
    return { feedback, tasks: extractTaskList(tasksMatch[1]) };
  }
  return {
    feedback: text.replace(/FEEDBACK\s*[:=]\s*/i, '').trim() || text.trim(),
    tasks: [],
  };
}

// Auto-read high-value files server-side so models that can't call tools still get
// real repository context before doing the work. Mirrors "agent reads context first".
async function loadAutoContext(repo: string, branch: string, token: string | undefined, treePaths: string[]): Promise<string> {
  const priority = (path: string): number => {
    const base = path.split('/').pop()?.toLowerCase() || '';
    if (/^readme(\.[a-z0-9]+)?$/.test(base)) return 100;
    if (/^package\.json$/.test(base)) return 90;
    if (/^\.env\.(example|sample)$/.test(base)) return 85;
    if (/^(next|vite|astro|nuxt)\.config\.[cm]?[jt]s$/.test(base)) return 80;
    if (/^tsconfig\.json$|^jsconfig\.json$|^pyproject\.toml$|^go\.mod$/.test(base)) return 75;
    if (/\.(tsx?|jsx?|py|go|rs|vue|svelte)$/.test(base)) return 60;
    if (/\.(css|scss|json|ya?ml|toml|md)$/.test(base)) return 40;
    return 10;
  };

  const candidates = treePaths
    .filter(
      (p) =>
        p &&
        !p.includes('node_modules') &&
        !p.includes('.next') &&
        !p.includes('dist') &&
        !p.includes('build') &&
        !p.includes('package-lock') &&
        !p.includes('pnpm-lock') &&
        !p.includes('yarn.lock') &&
        !p.includes('.lock')
    )
    .sort((a, b) => priority(b) - priority(a))
    .slice(0, 10);

  const parts: string[] = [];
  for (const path of candidates) {
    try {
      const text = await readFile(repo, path, branch, token);
      if (!text) continue;
      const truncated = text.length > 2500 ? text.slice(0, 2500) + '\n... [truncated]' : text;
      parts.push(`--- ${path} ---\n${truncated}`);
    } catch {}
    if (parts.join('\n').length > 15000) break;
  }
  return parts.join('\n\n');
}

async function parseAndAutoStageCodeBlocks(
  text: string,
  stage: (path: string, content: string) => void
): Promise<string[]> {
  const stagedPaths: string[] = [];
  const seen = new Set<string>();

  const sanitizePath = (p: string): string => {
    return p.replace(/[`"':*?<>|]/g, '').trim().replace(/^\.?\//, '');
  };

  const isValidPath = (p: string): boolean => {
    return Boolean(p && p.length >= 3 && p.includes('.') && !p.includes(' ') && !p.includes('\n'));
  };

  // 1. Preceding file title line right above code block:
  // e.g. ### `src/components/Header.tsx` or **File: src/App.tsx** or File: src/App.tsx
  const precedingHeadingPattern = /(?:###?|##|\*\*|File:?|Update:?|Creating:?|Writing:?)\s*[`"]?([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,10})[`"]?\s*[:\-]?\s*\r?\n+```[\w-]*\r?\n([\s\S]*?)```/gi;
  let match;
  while ((match = precedingHeadingPattern.exec(text)) !== null) {
    const rawPath = sanitizePath(match[1]);
    const fileContent = match[2];
    if (isValidPath(rawPath) && fileContent && !seen.has(rawPath) && fileContent.trim().length >= 6) {
      seen.add(rawPath);
      stage(rawPath, fileContent);
      stagedPaths.push(rawPath);
    }
  }

  // 2. Fence info variations: ```tsx:src/App.tsx, ```tsx src/App.tsx, ```tsx filepath="src/App.tsx"
  const fenceInfoPatterns = [
    /```[\w-]*[:= \t]+(?:filepath=|file=|path=)?["'`]?([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,10})["'`]?[ \t]*\r?\n([\s\S]*?)```/g,
    /```[\w-]*\r?\n\s*(?:\/\/|\/\*|#|<!--)\s*(?:filepath:|file:|path:)?\s*["'`]?([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,10})["'`]?\s*(?:\*\/|-->)?\s*\r?\n([\s\S]*?)```/g,
  ];

  for (const pattern of fenceInfoPatterns) {
    pattern.lastIndex = 0;
    while ((match = pattern.exec(text)) !== null) {
      const rawPath = sanitizePath(match[1]);
      const fileContent = match[2];
      if (isValidPath(rawPath) && fileContent && !seen.has(rawPath) && fileContent.trim().length >= 6) {
        seen.add(rawPath);
        stage(rawPath, fileContent);
        stagedPaths.push(rawPath);
      }
    }
  }

  return stagedPaths;
}


// ── Discussion phase (before the user approves anything) ─────────────────────────
// One agent, one thread, read-only tools. It ends in one of three ways:
//   - a text answer (questions, explanations, reviews)
//   - ask_user: it needs one fact from the user, and the run pauses
//   - create_plan: it proposes changes, and the run waits for approval. Nothing is written here.

interface ModelReply {
  text: string;
  toolCalls: Array<{ id: string; name: string; args: Record<string, any> }>;
  assistant: any;
}

interface DiscussInput {
  runId: string;
  provider: string;
  model?: string;
  apiKey: string;
  repo: string;
  branch: string;
  githubToken?: string;
  githubUsername: string | null;
  system: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  emit: (event: object) => void;
}

async function streamText(emit: (event: object) => void, text: string): Promise<void> {
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    emit({ type: 'chunk', content: (i > 0 ? ' ' : '') + words[i] });
    await new Promise((r) => setTimeout(r, 6));
  }
}

async function sendDiscussRequest(input: DiscussInput, thread: any[], isOpenAi: boolean, model: string): Promise<any> {
  const tools = AGENT_TOOLS.filter((t) => DISCUSS_TOOL_NAMES.has(t.function.name));
  let lastError = 'unknown error';
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = isOpenAi
      ? await fetchModel(OPENAI_COMPATIBLE_ENDPOINTS[input.provider] || OPENAI_COMPATIBLE_ENDPOINTS.openrouter, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${input.apiKey}`,
            'Content-Type': 'application/json',
            ...(input.provider === 'openrouter' ? { 'HTTP-Referer': 'https://gocodar.dev', 'X-Title': 'GoCodar IDE' } : {}),
          },
          body: JSON.stringify({
            model,
            messages: thread,
            tools,
            tool_choice: 'auto',
            ...openAiCompatParams(input.provider, model),
          }),
        })
      : await fetchModel('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': input.apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            system: input.system,
            messages: thread,
            tools: tools.map((t: any) => ({
              name: t.function.name,
              description: t.function.description,
              input_schema: t.function.parameters,
            })),
            ...anthropicParams(model),
          }),
        });

    const raw = await res.text();
    let data: any = {};
    try {
      data = JSON.parse(raw);
    } catch {}
    const errMsg = !res.ok
      ? String(data?.error?.message || data?.error || raw || `HTTP ${res.status}`)
      : data?.error
        ? String(data.error?.message || JSON.stringify(data.error))
        : '';
    if (!errMsg) return data;

    lastError = errMsg;
    const transient = res.status >= 500 || /upstream|overloaded|temporar|server error/i.test(errMsg);
    if (!transient) break;
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }
  throw new Error(`Model error: ${lastError.slice(0, 500)}`);
}

function parseDiscussReply(data: any, isOpenAi: boolean): ModelReply {
  if (isOpenAi) {
    const message = data?.choices?.[0]?.message;
    if (!message) throw new Error('No response choice returned from AI model.');
    const toolCalls = (message.tool_calls || []).map((tc: any) => {
      let args: Record<string, any> = {};
      try {
        args = JSON.parse(tc.function?.arguments || '{}');
      } catch {}
      return { id: String(tc.id || ''), name: String(tc.function?.name || ''), args };
    });
    return { text: cleanModelOutput(String(message.content || '')), toolCalls, assistant: message };
  }
  const blocks: any[] = Array.isArray(data?.content) ? data.content : [];
  if (blocks.length === 0) throw new Error('No response content returned from AI model.');
  const text = cleanModelOutput(blocks.filter((b) => b.type === 'text').map((b) => b.text || '').join(''));
  const toolCalls = blocks
    .filter((b) => b.type === 'tool_use')
    .map((b) => ({ id: String(b.id || ''), name: String(b.name || ''), args: (b.input && typeof b.input === 'object' ? b.input : {}) as Record<string, any> }));
  return { text, toolCalls, assistant: { role: 'assistant', content: blocks } };
}

function appendToolResults(thread: any[], isOpenAi: boolean, results: Array<{ id: string; content: string }>): void {
  if (isOpenAi) {
    for (const r of results) thread.push({ role: 'tool', tool_call_id: r.id, content: r.content });
  } else {
    thread.push({
      role: 'user',
      content: results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.content })),
    });
  }
}

async function runDiscussion(input: DiscussInput): Promise<void> {
  const isOpenAi = isOpenAICompatible(input.provider);
  const model = resolveModel(input.provider, input.model);
  const emit = input.emit;
  const notify = (kind: 'run_completed' | 'attention' | 'run_failed', title: string, detail: string) =>
    notifyUser(input.githubUsername ?? '', {
      type: kind,
      title,
      body: `${input.repo ? `${input.repo}: ` : ''}${detail}`.slice(0, 200),
      url: '/app',
      tag: 'gocodar-run',
    });
  const thread: any[] = isOpenAi ? [{ role: 'system', content: input.system }, ...input.history] : [...input.history];

  emit({ type: 'run_info', phase: 'discuss', base_branch: input.branch, agent_branch: null, run_log_id: input.runId });

  let spokeBefore = false;
  for (let round = 1; round <= DISCUSS_MAX_ROUNDS; round++) {
    const reply = parseDiscussReply(await sendDiscussRequest(input, thread, isOpenAi, model), isOpenAi);
    thread.push(reply.assistant);

    if (reply.text) {
      if (spokeBefore) await streamText(emit, '\n\n');
      await streamText(emit, reply.text);
      spokeBefore = true;
    }

    if (reply.toolCalls.length === 0) {
      if (!reply.text) throw new Error('AI model returned an empty response. Please try again or switch to a different model.');
      emit({ type: 'done', content: reply.text });
      await updateRunLog(input.runId, { status: 'completed', completion_summary: reply.text.slice(0, 4000), files_written: 0, rounds: round });
      await notify('run_completed', 'Answer ready', reply.text.split('\n').find((l) => l.trim())?.trim().slice(0, 180) || 'Answer ready');
      return;
    }

    const results: Array<{ id: string; content: string }> = [];
    for (const tc of reply.toolCalls) {
      if (tc.name === 'ask_user') {
        const question = String(tc.args.question ?? '').trim().slice(0, 1500) || 'I need more information before I continue.';
        emit({ type: 'needs_input', question });
        await updateRunLog(input.runId, { status: 'needs_input', completion_summary: question.slice(0, 4000), rounds: round });
        await notify('attention', 'Agent has a question', question.split('\n')[0].slice(0, 180));
        return;
      }

      if (tc.name === 'create_plan') {
        const plan = parsePlanInput(tc.args);
        if (!plan) {
          results.push({ id: tc.id, content: 'Error: create_plan needs a title, a summary, and at least one step. Call it again with all three.' });
          continue;
        }
        const answer = reply.text || plan.summary || `Proposed plan: ${plan.title}`;
        emit({ type: 'plan_ready', plan });
        emit({ type: 'done', content: answer });
        await updateRunLog(input.runId, { status: 'awaiting_approval', completion_summary: answer.slice(0, 4000), rounds: round });
        await notify('attention', 'Plan ready for review', plan.title.slice(0, 180));
        return;
      }

      emit({ type: 'tool_call', tool: tc.name, args: tc.args, id: tc.id });
      let content: string;
      try {
        content = await executeTool(tc.name, tc.args, input.repo, input.branch, input.githubToken, {
          allowWrite: false,
          stage: () => {},
        });
        emit({ type: 'tool_result', tool: tc.name, id: tc.id, result: content });
      } catch (err) {
        const message = (err as Error).message || String(err);
        content = `Error: ${message}`;
        emit({ type: 'tool_error', tool: tc.name, id: tc.id, error: message });
      }
      results.push({ id: tc.id, content });
    }
    appendToolResults(thread, isOpenAi, results);
  }

  // Research limit reached without an answer or a plan. Say so instead of looping forever.
  const notice = 'I stopped after several research steps without reaching an answer. Ask me a narrower question, or ask me to continue.';
  emit({ type: 'done', content: notice });
  await updateRunLog(input.runId, { status: 'completed', completion_summary: notice, files_written: 0, rounds: DISCUSS_MAX_ROUNDS });
}

/** Input for one agent run. Secrets are passed in already decrypted, and only in memory. */
export interface AgentRunInput {
  runId: string;
  userId: string;
  githubUsername: string | null;
  messages: any[];
  provider: string;
  model?: string;
  apiKey: string;
  repo?: string;
  branch?: string;
  githubToken?: string;
  /** Set only when the user approved a plan. Without it the run discusses and may propose a plan, but never writes. */
  approvedPlan?: AgentPlan;
  emit: (event: object) => void;
  signal?: AbortSignal;
}

/**
 * Build verification is switched off (decision: skip it for now). The verification code paths are kept
 * intact, and this single constant turns them back on when the GitHub Actions check is ready.
 */
const BUILD_VERIFICATION_ENABLED = false;

/** Run-state lives in agent_run_logs and agent_run_events now. Kept as a no-op for the old call sites. */
function recordRunInMemory(_id: string, _data: unknown): void {}

/**
 * Runs one agent turn loop to completion. Called by the Render worker, not by a web request.
 * Every progress event goes through input.emit (the worker stores them for the UI to read).
 */
export async function runAgent(input: AgentRunInput): Promise<void> {
  const clientMessages = input.messages;
  const provider = input.provider || 'openrouter';
  const model = input.model;
  const repo = input.repo;
  const branch = input.branch || 'main';
  const effectiveGithubToken = input.githubToken || undefined;
  const effectiveApiKey = input.apiKey.trim();
  const notifyRun = (kind: 'run_completed' | 'attention' | 'run_failed', title: string, detail: string) =>
    notifyUser(input.githubUsername ?? '', {
      type: kind,
      title,
      body: `${repo ? `${repo}: ` : ''}${detail}`.slice(0, 200),
      url: '/app',
      tag: 'gocodar-run',
    });

  const lastUserPrompt = [...(clientMessages || [])].reverse().find((m: any) => m.role === 'user')?.content || '';

  // Writes happen only after the user approves a plan. The approved plan is the only thing that enables them.
  const approvedPlan = input.approvedPlan;

  const normalizedModel = resolveModel(provider, model);
  const isOpenAiCompat = isOpenAICompatible(provider);
  const enqueue = (data: object) => {
    if (input.signal?.aborted) throw new Error('Run cancelled by user.');
    input.emit(data);
  };
      let runLogId: string | null = null;

      try {
        const specialist = compileSpecialistPrompt(
          approvedPlan ? `${approvedPlan.title} ${approvedPlan.summary} ${lastUserPrompt}` : lastUserPrompt
        );
        const persona = specialist.persona;

        enqueue({ type: 'start' });
        enqueue({
          type: 'skill_persona',
          persona: persona.name,
          title: persona.title,
          icon: persona.icon,
        });

        let repoTree = '';
        if (repo && effectiveGithubToken) {
          const ghHdrs = await ghHeaders(effectiveGithubToken);
          for (const ref of [branch, 'HEAD']) {
            try {
              const res = await fetch(
                `https://api.github.com/repos/${repo}/git/trees/${ref}?recursive=1`,
                { headers: ghHdrs }
              );
              if (res.ok) {
                const data = await res.json();
                if (data.tree && Array.isArray(data.tree)) {
                  repoTree = data.tree
                    .filter((f: any) => f.type === 'blob')
                    .map((f: any) => f.path)
                    .slice(0, 120)
                    .join('\n');
                  break;
                }
              }
            } catch {}
          }
        }
        if (!repoTree) {
          try {
            const listAll = (dir: string, base = ''): string[] => {
              const entries = fs.readdirSync(dir, { withFileTypes: true });
              const res: string[] = [];
              for (const e of entries) {
                if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'dist' || e.name === '.next') continue;
                const rel = base ? `${base}/${e.name}` : e.name;
                if (e.isDirectory()) {
                  res.push(...listAll(path.join(dir, e.name), rel));
                } else {
                  res.push(rel);
                }
                if (res.length > 120) break;
              }
              return res;
            };
            repoTree = listAll(localWorkspaceRoot()).slice(0, 120).join('\n');
          } catch {}
        }

        let autoContext = '';
        if (repo && repoTree && effectiveGithubToken) {
          try {
            autoContext = await loadAutoContext(repo, branch, effectiveGithubToken, repoTree.split('\n'));
          } catch {}
        }

        let remoteMemory = '';
        if (repo && effectiveGithubToken) {
          try {
            remoteMemory = await buildRemoteMemoryContext(repo, branch, effectiveGithubToken);
          } catch {}
        }

        const contextBlock = `${repo ? `You are attached to repository: ${repo} (branch: ${branch}).\n\n` : ''}${repoTree ? `Repository file tree:\n${repoTree}\n` : ''}${autoContext ? `\nKEY FILE CONTENTS (read by GoCodar so you don't need to re-read them):\n${autoContext}\n` : ''}${remoteMemory ? `\n${remoteMemory}\n` : ''}`;

        // ── Discussion (no approved plan yet): answer, ask, or propose a plan. Nothing here can write. ──
        if (!approvedPlan) {
          const discussSystem = `You are GoCodar's coding agent for the repository attached to this chat (${persona.title} ${persona.icon}). Decide what the user needs, then respond in the matching form:

1. A question, explanation, or review: answer directly in plain prose. Use read_file, list_files, and search_code when the answer depends on the code. Do not call create_plan.
2. A request to change the code (add, build, fix, refactor, rename, remove): read the files involved first, then call create_plan once. Put the proposed changes in the plan, not in your reply. Nothing is written until the user approves the plan.
3. Information the repository cannot give you: call ask_user with one specific question, and include the options when there are some.

Rules:
- Never create a plan for a question. Never answer a change request without calling create_plan.
- Plan steps are concrete and ordered, e.g. "Update src/App.tsx to render the header component".
- Keep answers short. Plain prose. No markdown bold, no em dashes, no exclamation marks.
- Do not narrate tool use. Do not claim that you have changed or committed anything.

${specialist.instructions}

${contextBlock}`;

          await runDiscussion({
            runId: input.runId,
            provider,
            model,
            apiKey: effectiveApiKey,
            repo: repo || '',
            branch,
            githubToken: effectiveGithubToken,
            githubUsername: input.githubUsername,
            system: discussSystem,
            history: (clientMessages as any[])
              .map((m: any): { role: 'user' | 'assistant'; content: string } => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content || '',
              }))
              .filter((m) => m.content.trim().length > 0),
            emit: enqueue,
          });
          return;
        }

        // ── Execution (plan approved): a Worker carries out each step and commits it. ──
        const planText = formatPlanForPrompt(approvedPlan);

        const orchestratorSystem = `You are GoCodar's Orchestrator AI (${persona.title} ${persona.icon}). The user approved the plan below. A separate Worker AI carries out each step and commits it to GitHub. You never do the work yourself. Your only job is to decide whether more steps are needed or the work is finished.

${specialist.instructions}

${contextBlock}
USER REQUEST:
${lastUserPrompt}

APPROVED PLAN:
${planText}

Rules:
- Later turns: the Worker's FEEDBACK appears in the conversation. If an approved step is still unfinished, assign it.
- Reply DONE only when the Worker's latest FEEDBACK confirms that real files were written for every approved step. Do not stop between steps to ask for permission. The steps run in order, and the changes are committed once at the end.
- Reply with EXACTLY ONE line starting with one of these prefixes:
  TASK: <one specific task for the Worker>
  DONE: <short summary of what changed>
- Never write code. Never output anything except the single prefixed line.`;

        const workerSystem = `You are the Worker AI executing an approved plan for GoCodar. You perform exactly ONE task assigned by the Orchestrator AI. You do not plan, negotiate, or propose. You DO the work.

${specialist.instructions}

${contextBlock}
APPROVED PLAN:
${planText}

CRITICAL EXECUTION RULES:
1. Read the relevant files FIRST with read_file / list_files / search_code when you need their current content.
2. Apply changes with write_file or create_file. Writes are staged for the whole plan and committed together at the end. Always write complete files, never partial snippets. Later steps can read files you already changed.
3. If tool calls are unavailable, output each file as a fenced code block whose first line is a comment with its path:
\`\`\`typescript
// path/to/file.tsx
...full code...
\`\`\`
4. When done, reply on a new line: FEEDBACK: <1-2 sentences on what you did and whether it succeeded or what blocked you>
5. After you have read files, apply the changes in the same session. Reading without writing is a failed task. If you find work the approved plan missed, end your reply with TASKS listing it.
6. Direct prose only. No markdown bold, no asterisks, no em dashes, no exclamation marks.
7. Never finish after only reading files. Once you have enough context, apply the changes with write_file or create_file.
8. TASKS items must be concrete actions.`;

        // ── One brain, two hats ─────────────────────────────────────────────────
        // BOTH roles (orchestrator + worker) run on the model/key the user connected
        // in the app. They differ only by system prompt and tool access.
        //
        // Branch-per-run: in build mode the agent works on a disposable
        // agent/<stamp> branch so the user's branch is never touched directly.
        let activeBranch = branch;
        if (repo && effectiveGithubToken) {
          try {
            const agentBranch = await createAgentBranch(repo, branch, effectiveGithubToken);
            if (agentBranch) activeBranch = agentBranch;
            else {
              enqueue({
                type: 'tool_error',
                tool: 'create_branch',
                id: `branch_${Date.now()}`,
                error: `Could not create agent branch; falling back to writing directly on ${branch}. Check token permissions.`,
              });
            }
          } catch (err) {
            console.warn('Agent branch creation failed:', err);
          }
        }

        const createdRunLogId: string | null = input.runId;
        runLogId = createdRunLogId;
        await updateRunLog(runLogId, { agent_branch: activeBranch });

        enqueue({ type: 'run_info', phase: 'execute', base_branch: branch, agent_branch: activeBranch, run_log_id: runLogId });

        const history: Array<{ role: 'user' | 'assistant'; content: string }> = (clientMessages as any[])
          .map(
            (m: any): { role: 'user' | 'assistant'; content: string } => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content || '',
            })
          )
          .filter((m: any) => m.content.trim().length > 0);

        const MAX_ROUNDS = 18;
        let turn = 0;
        // Execution starts with the Worker on the approved steps. The Orchestrator only decides when the work is done.
        let role: 'orchestrator' | 'worker' = 'worker';
        let taskSet: string[] = [];
        const preloadedPlanTasks: string[] = [...approvedPlan.steps];
        let pendingTasks: string[] = [...approvedPlan.steps];

        let writtenFileCount = 0;
        let forcedAssignments = 0;
        let workerToolsDisabled = false;
        let consecutiveToolErrors = 0;
        let lastToolSig = '';
        let sameToolCount = 0;
        let workerStatusShown = false;
        let retries = 3;
        let turnMessages: any[] = [];
        let workerMessages: any[] = [];
        let orchestratorMessages: any[] = [];
        let taskThreadStarted = false;
        let emptyReplies = 0;

        // Writes are staged for the whole run and committed ONCE, when the run finishes or pauses.
        // Every approved step runs against the same staged set, so the user reviews one complete change.
        const stagedWrites: Array<{ path: string; content: string }> = [];
        /** Every path the run has changed, staged or committed. Drives the "did anything change" checks. */
        const changedPaths = new Set<string>();
        const stageWrite = (filePath: string, content: string) => {
          stagedWrites.push({ path: filePath, content });
          changedPaths.add(filePath);
          forcedAssignments = 0;
        };
        const readOverlay = (filePath: string): string | undefined => {
          for (let i = stagedWrites.length - 1; i >= 0; i--) {
            if (stagedWrites[i].path === filePath) return stagedWrites[i].content;
          }
          return undefined;
        };

        const flushStagedWrites = async (label: string): Promise<boolean> => {
          if (!stagedWrites.length) return true;
          // Last write to a path wins, so a file edited in two steps is committed once with its final content.
          const byPath = new Map<string, string>();
          for (const w of stagedWrites) byPath.set(w.path, w.content);
          stagedWrites.splice(0, stagedWrites.length);
          const files = Array.from(byPath, ([p, content]) => ({ path: p, content }));
          if (!repo || !effectiveGithubToken) {
            for (const f of files) {
              try {
                const full = safeLocalPathOrNull(f.path);
                if (!full) continue;
                fs.mkdirSync(path.dirname(full), { recursive: true });
                fs.writeFileSync(full, f.content, 'utf8');
              } catch (e) {
                console.warn('Local write fallback error:', e);
              }
            }
            writtenFileCount += files.length;
            forcedAssignments = 0;
            const result = `Written to local workspace (${files.length} file(s)): ${files.map((f) => f.path).join(', ')}`;
            enqueue({ type: 'tool_result', tool: 'atomic_commit', id: `ac_${Date.now()}`, result });
            turnMessages.push({
              role: 'user',
              content: `WRITTEN successfully. ${result}`,
            });
            return true;
          }
          try {
            const sha = await commitFilesAtomically(
              repo,
              activeBranch,
              files,
              `${label}: ${files.map((f) => f.path).join(', ')}`,
              effectiveGithubToken
            );
            writtenFileCount += files.length;
            forcedAssignments = 0;
            const result = `Atomic commit ${sha.slice(0, 7)} on branch ${activeBranch} (${files.length} file(s)): ${files.map((f) => f.path).join(', ')}`;
            // commitSha and files let the UI show this commit's diff without parsing the text above.
            enqueue({
              type: 'tool_result',
              tool: 'atomic_commit',
              id: `ac_${Date.now()}`,
              result,
              commitSha: sha,
              files: files.map((f) => f.path),
              branch: activeBranch,
            });
            turnMessages.push({
              role: 'user',
              content: `COMMITTED successfully. ${result}`,
            });
            return true;
          } catch (err) {
            const msg = `ATOMIC COMMIT FAILED: ${(err as Error).message || err}. The ${files.length} staged file(s) were NOT committed.`;
            enqueue({ type: 'tool_error', tool: 'atomic_commit', id: `ac_${Date.now()}`, error: msg });
            turnMessages.push({ role: 'user', content: msg });
            return false;
          }
        };

        // Which wire format the CURRENT turn's request used. The orchestrator is
        // always OpenAI-compatible (OpenRouter); the worker follows its own provider.
        let turnIsOpenAiCompat = isOpenAiCompat;

        // Single brain on the user's connected provider/key/model, in two separate threads:
        //  - orchestrator: rebuilt from `history` on every orchestrator turn (no tool state kept).
        //  - worker: created once from `history`, then PERSISTS across turns so its tool calls and
        //    tool results survive. Orchestrator turns never touch it.
        // `turnMessages` always points at the thread used by the current request.
        const buildModelRequest = (sysContent: string, useTools: boolean): Promise<Response> => {
          const isWorkerTurn = role === 'worker';
          turnIsOpenAiCompat = isOpenAiCompat;
          if (isWorkerTurn) {
            if (!taskThreadStarted) {
              workerMessages = turnIsOpenAiCompat
                ? [{ role: 'system', content: sysContent }, ...history]
                : [...history];
              taskThreadStarted = true;
            }
            turnMessages = workerMessages;
          } else {
            orchestratorMessages = turnIsOpenAiCompat
              ? [{ role: 'system', content: sysContent }, ...history]
              : [...history];
            turnMessages = orchestratorMessages;
          }

          const activeAgentTools = AGENT_TOOLS.filter((t: any) => EXECUTE_TOOL_NAMES.has(t.function.name));

          if (turnIsOpenAiCompat) {
            const reqBody: Record<string, unknown> = {
              model: normalizedModel,
              messages: turnMessages,
              ...openAiCompatParams(provider, normalizedModel),
            };
            if (useTools) {
              reqBody.tools = activeAgentTools;
              reqBody.tool_choice = 'auto';
            }
            return fetchModel(
              OPENAI_COMPATIBLE_ENDPOINTS[provider] || OPENAI_COMPATIBLE_ENDPOINTS.openrouter,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${effectiveApiKey}`,
                  'Content-Type': 'application/json',
                  ...(provider === 'openrouter'
                    ? { 'HTTP-Referer': 'https://gocodar.dev', 'X-Title': 'GoCodar IDE' }
                    : {}),
                },
                body: JSON.stringify(reqBody),
              }
            );
          }

          // Anthropic rejects assistant prefill: the request must end with a user message.
          // Only the outgoing copy changes; the stored thread keeps its own order.
          const anthropicMessages =
            turnMessages.length > 0 && turnMessages[turnMessages.length - 1].role === 'assistant'
              ? [...turnMessages, { role: 'user', content: 'Continue with the next step.' }]
              : turnMessages;
          const reqBody: Record<string, unknown> = {
            model: normalizedModel,
            system: sysContent,
            messages: anthropicMessages,
            ...anthropicParams(normalizedModel),
          };
          if (useTools) {
            reqBody.tools = activeAgentTools.map((t: any) => ({
              name: t.function.name,
              description: t.function.description,
              input_schema: t.function.parameters,
            }));
          }
          return fetchModel('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'x-api-key': effectiveApiKey,
              'anthropic-version': '2023-06-01',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(reqBody),
          });
        };

        const streamWords = async (text: string) => {
          const words = text.split(' ');
          for (let i = 0; i < words.length; i++) {
            enqueue({ type: 'chunk', content: (i > 0 ? ' ' : '') + words[i] });
            await new Promise((r) => setTimeout(r, 6));
          }
        };

        const emitRoleStatus = (r: 'orchestrator' | 'worker', label: string) => {
          const id = `${r}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const tool = r === 'orchestrator' ? 'orchestrator_ai' : 'worker_ai';
          enqueue({ type: 'tool_call', tool, args: { task: label }, id });
          enqueue({ type: 'tool_result', tool, id, result: label });
        };

                const finalizeDone = async (summary: string, mergeData?: any) => {
          await streamWords(summary);
          enqueue({ type: 'done', content: summary, ...(mergeData ? { mergeData } : {}) });
        };

        let currentTaskIndex = 0;
        let totalPlanTasks = pendingTasks.length;

        const assignToWorker = (task: string) => {
          workerToolsDisabled = false;
          consecutiveToolErrors = 0;
          workerStatusShown = false;
          emptyReplies = 0;
          currentTaskIndex++;
          emitRoleStatus('worker', task);
          enqueue({
            type: 'task_started',
            taskIndex: currentTaskIndex,
            totalTasks: totalPlanTasks || currentTaskIndex,
            task,
          });
          const taskAssignment = `ASSIGNED TASK (execute now, then reply with FEEDBACK: ...):\n${task}`;
          history.push({ role: 'user', content: taskAssignment });
          // The worker's own thread continues; a brand-new thread is built from history on its first turn.
          if (taskThreadStarted) {
            workerMessages.push({ role: 'user', content: taskAssignment });
          }
          role = 'worker';
        };

        // The agent asked the user a question. The run stops here in a paused state. The user's reply
        // starts a new run from the same conversation, so nothing is lost and nothing keeps running.
        const pauseForInput = async (question: string) => {
          // Pausing ends this run, so the work done so far is committed now. The user can review it before the next run.
          await flushStagedWrites('agent paused for input');
          const text = question.trim().slice(0, 1500) || 'The agent needs more information before it continues.';
          enqueue({ type: 'needs_input', question: text });
          await updateRunLog(runLogId, {
            status: 'needs_input',
            completion_summary: text.slice(0, 4000),
            rounds: turn,
            agent_branch: activeBranch,
          });
          await notifyRun('attention', 'Agent has a question', text.split('\n')[0].slice(0, 180));
        };

        const runVerification = async (): Promise<'queued' | VerificationResult | null> => {
          if (
            !repo ||
            writtenFileCount === 0 ||
            !BUILD_VERIFICATION_ENABLED
          ) {
            return null;
          }

          const jobId = await enqueueVerificationJob({
            repo,
            branch: activeBranch,
            token: effectiveGithubToken,
            runLogId: runLogId,
          });
          if (jobId) {
            enqueue({
              type: 'execution_queued',
              detail: 'Build verification queued and running in the background',
            });
            await updateRunLog(runLogId, { verification_status: 'queued' });
            return 'queued';
          }

          // Inline fallback: verify inside this request safely.
          enqueue({ type: 'execution_started', detail: 'Verifying changes: checking build on agent branch' });
          const vr = await verifyProjectBuild(repo, activeBranch, effectiveGithubToken);
          enqueue({
            type: 'execution_completed',
            ok: vr.ok,
            stage: vr.stage,
            detail: vr.output ? tail(vr.output, 1200) : undefined,
          });
          await updateRunLog(runLogId, {
            verification_status: vr.ok ? 'passed' : `failed_${vr.stage}`,
            verification_output: vr.output?.slice(0, 8000),
          });
          return vr;
        };

        const completeRun = async (rawSummary: string) => {
          // All approved steps are done: commit the whole change set once, before reporting on it.
          const committed = await flushStagedWrites('agent run');
          let summary = rawSummary;
          if (!committed) {
            summary += '\n\nWarning: the changes could not be committed. Nothing was written to the branch.';
          }
          if (writtenFileCount === 0) {
            summary += '\n\nWarning: the run finished without writing any files.';
          } else {
            const remaining = pendingTasks.length + taskSet.length;
            if (remaining > 0) summary += `\n\nWarning: ${remaining} planned task(s) were left unfinished.`;
          }
          const ver = await runVerification();
          if (ver === 'queued') {
            summary += `\n\nBuild verification is running in the background. The result will appear here shortly; check the Changes tab before merging ${activeBranch}.`;
          } else if (ver && !ver.ok) {
            summary += `\n\nVERIFICATION FAILED during ${vrStageLabel(ver.stage)} (exit code ${ver.exitCode ?? 'unknown'}). The changes are committed on the agent branch but did NOT build. Do not merge yet.`;
          }
          if (activeBranch !== branch) {
            summary += `\n\nAll changes were committed to branch ${activeBranch} (based on ${branch}). Review the diff and merge when satisfied.`;
          }
          let mergeData: {
            baseBranch: string;
            agentBranch: string;
            filesChanged: number;
            additions: number;
            deletions: number;
          } | null = null;

          if (repo && activeBranch !== branch) {
            const diffStats = await getBranchCompareSummary(repo, branch, activeBranch, effectiveGithubToken);
            mergeData = {
              baseBranch: branch,
              agentBranch: activeBranch,
              filesChanged: diffStats?.filesChanged ?? writtenFileCount,
              additions: diffStats?.additions ?? 0,
              deletions: diffStats?.deletions ?? 0,
            };
          }

          await finalizeDone(summary, mergeData);
          const verificationFailed = Boolean(ver && ver !== 'queued' && !ver.ok);
          await updateRunLog(runLogId, {
            status: verificationFailed ? 'completed_verification_failed' : 'completed',
            completion_summary: summary.slice(0, 4000),
            files_written: writtenFileCount,
            rounds: turn,
            agent_branch: activeBranch,
          });

          const firstLine = summary.split('\n').find((l) => l.trim())?.trim() || 'Run finished';
          if (verificationFailed) {
            await notifyRun('attention', 'Build failed on agent branch', 'Review the logs before merging.');
          } else {
            await notifyRun('run_completed', 'Agent finished', firstLine);
          }
        };

        // Start on the first approved step right away.
        assignToWorker(pendingTasks.shift() || approvedPlan.title);

        while (turn < MAX_ROUNDS) {
          turn++;
          const isWorker = (role as 'orchestrator' | 'worker') === 'worker';
          const useTools = isWorker && !workerToolsDisabled;
          const sysContent = isWorker ? workerSystem : orchestratorSystem;

          if (!isWorker) emitRoleStatus('orchestrator', 'evaluating progress and assigning next task');

          let modelRes: Response;
          try {
            modelRes = await buildModelRequest(sysContent, useTools);
          } catch (err) {
            enqueue({ type: 'error', error: `Model request failed: ${(err as Error).message || err}` });
            break;
          }

          if (!modelRes.ok) {
            const errText = await modelRes.text();
            const chokedOnTools = useTools && /upstream|internal/i.test(errText);
            if ((modelRes.status >= 500 || /upstream|internal|server error|overloaded|temporar/i.test(errText)) && retries > 0) {
              retries--;
              if (chokedOnTools) workerToolsDisabled = true;
              continue;
            }
            const lastMsg = turnMessages[turnMessages.length - 1];
            const where = `[thread=${role}, messages=${turnMessages.length}, last=${lastMsg?.role ?? 'none'}]`;
            enqueue({ type: 'error', error: `Model API error (${modelRes.status}) ${where}: ${errText}` });
            await updateRunLog(runLogId, { status: 'failed', error_message: `Model API error ${modelRes.status}`.slice(0, 2000), rounds: turn });
            await notifyRun('run_failed', 'Agent run failed', `Model API error ${modelRes.status}. Open GoCodar to retry or switch model.`);
            break;
          }

          const modelData = await modelRes.json();

          if (modelData?.error) {
            const errMsg =
              typeof modelData.error === 'string'
                ? modelData.error
                : modelData.error?.message || JSON.stringify(modelData.error);
            const chokedOnTools = useTools && /upstream|internal/i.test(errMsg);
            if (/upstream|internal|server error|overloaded|temporar|502|503/i.test(errMsg) && retries > 0) {
              retries--;
              if (chokedOnTools) workerToolsDisabled = true;
              continue;
            }
            enqueue({ type: 'error', error: `Model error: ${errMsg}` });
            await updateRunLog(runLogId, { status: 'failed', error_message: `Model error: ${errMsg}`.slice(0, 2000), rounds: turn });
            await notifyRun('run_failed', 'Agent run failed', 'The model returned an error. Open GoCodar to retry.');
            break;
          }

          let turnContent = '';
          let toolCalls: Array<{ id: string; name: string; args: Record<string, string> }> = [];
          let hasToolCalls = false;

          if (turnIsOpenAiCompat) {
            const choice = modelData.choices?.[0];
            if (!choice) {
              enqueue({ type: 'error', error: 'No response choice returned from AI model.' });
              break;
            }
            const message = choice.message as {
              content?: string;
              tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
            };
            turnMessages.push(message);
            turnContent = message.content || '';
            toolCalls = (message.tool_calls || []).map((tc) => {
              let args: Record<string, string> = {};
              try {
                args = JSON.parse(tc.function.arguments);
              } catch {}
              return { id: tc.id, name: tc.function.name, args };
            });
            hasToolCalls = choice.finish_reason === 'tool_calls' || toolCalls.length > 0;
          } else {
            if (!modelData.content) {
              enqueue({ type: 'error', error: 'No response content returned from AI model.' });
              break;
            }
            interface AnthropicContentBlock {
              type: string;
              text?: string;
              id?: string;
              name?: string;
              input?: unknown;
            }
            const blocks = modelData.content as AnthropicContentBlock[];
            turnMessages.push({ role: 'assistant', content: modelData.content });
            turnContent = blocks
              .filter((b) => b.type === 'text')
              .map((b) => b.text || '')
              .join('');
            toolCalls = blocks
              .filter((b) => b.type === 'tool_use')
              .map((b) => {
                let args: Record<string, string> = {};
                try {
                  args = typeof b.input === 'string' ? JSON.parse(b.input) : (b.input as Record<string, string>) || {};
                } catch {}
                return { id: b.id || '', name: b.name || '', args };
              });
            hasToolCalls = toolCalls.length > 0;
          }

          if (hasToolCalls) {
            if (!isWorker) {
              hasToolCalls = false;
              toolCalls = [];
            } else {
              // The worker asked the user something: pause the run instead of guessing.
              const askCall = toolCalls.find((tc) => tc.name === 'ask_user');
              if (askCall) {
                await pauseForInput(String(askCall.args?.question ?? ''));
                break;
              }

              if (!workerStatusShown) {
                workerStatusShown = true;
                emitRoleStatus('worker', 'executing assigned task');
              }
              const answeredToolIds = new Set<string>();
              for (const tc of toolCalls) {
                const toolName = tc.name;
                const toolArgs = tc.args || {};

                // Free models sometimes re-issue the exact same tool call over and
                // over (e.g. re-reading the same file). Detect and block repeats so
                // the worker actually proceeds to the work after reading.
                const sig = `${toolName}:${JSON.stringify(toolArgs)}`;
                if (sig === lastToolSig) sameToolCount++;
                else {
                  sameToolCount = 1;
                  lastToolSig = sig;
                }

                if (sameToolCount > 2) {
                  const blockedMsg = 'Blocked: you already performed this exact tool call and have its result. Do not repeat it. Take the next action to finish your task NOW by applying changes with write_file/create_file, or reply with FEEDBACK: summarizing your progress.';
                  enqueue({ type: 'tool_error', tool: toolName, id: tc.id, error: 'Repeated identical tool call blocked.' });
                  answeredToolIds.add(tc.id);
                  if (turnIsOpenAiCompat) {
                    turnMessages.push({ role: 'tool', tool_call_id: tc.id, content: blockedMsg });
                  } else {
                    turnMessages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tc.id, content: blockedMsg }] });
                  }
                  if (sameToolCount > 4) {
                    turnMessages.push({ role: 'user', content: 'You keep repeating the same tool call. Stop using tools and apply the changes you already have enough context for, or reply with FEEDBACK: describing your progress and what blocked you.' });
                    workerToolsDisabled = true;
                  }
                  break;
                }

                const updatedPersona = detectSkillPersona(lastUserPrompt, toolArgs.path);
                enqueue({
                  type: 'skill_persona',
                  persona: updatedPersona.name,
                  title: updatedPersona.title,
                  icon: updatedPersona.icon,
                });

                enqueue({ type: 'tool_call', tool: toolName, args: toolArgs, id: tc.id });

                let toolResult = '';
                try {
                  toolResult = await executeTool(toolName, toolArgs, repo || '', activeBranch, effectiveGithubToken, {
                    allowWrite: true,
                    stage: stageWrite,
                    readOverlay,
                  });
                  consecutiveToolErrors = 0;
                  enqueue({ type: 'tool_result', tool: toolName, id: tc.id, result: toolResult });
                } catch (err) {
                  toolResult = `Error: ${(err as Error).message || err}`;
                  consecutiveToolErrors++;
                  enqueue({ type: 'tool_error', tool: toolName, id: tc.id, error: (err as Error).message || String(err) });
                }

                answeredToolIds.add(tc.id);
                if (turnIsOpenAiCompat) {
                  turnMessages.push({ role: 'tool', tool_call_id: tc.id, content: toolResult });
                } else {
                  turnMessages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tc.id, content: toolResult }] });
                }
              }

              // Every issued tool call must receive a result or the next request is
              // rejected by the provider (OpenAI/Anthropic both require it).
              for (const tc of toolCalls) {
                if (answeredToolIds.has(tc.id)) continue;
                const skipMsg = 'Skipped: not needed to finish the task. Proceed with the actual implementation.';
                if (turnIsOpenAiCompat) {
                  turnMessages.push({ role: 'tool', tool_call_id: tc.id, content: skipMsg });
                } else {
                  turnMessages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tc.id, content: skipMsg }] });
                }
              }

              // Stop the worker from chasing a permanently-failing tool call;
              // report feedback to the orchestrator instead of retrying forever.
              if (consecutiveToolErrors >= 3) {
                const stopMsg = 'Stop retrying the failing operation. The repository rejected the recent tool calls (likely a missing or invalid GitHub token, or no write permission). Reply now with FEEDBACK: describing what was accomplished and what blocked you. Do not call any more tools.';
                turnMessages.push({ role: 'user', content: stopMsg });
                workerToolsDisabled = true;
              }

              // Writes stay staged until the run ends or pauses.
              continue;
            }
          }

          const finalContent = turnContent.trim();
          if (!finalContent) {
            // Free models sometimes return an empty message right after tool rounds.
            // Nudge the worker to continue instead of aborting the whole run.
            if (isWorker && emptyReplies < 2) {
              emptyReplies++;
              turnMessages.push({
                role: 'user',
                content: 'Your last reply was empty. Continue the assigned task NOW: apply the needed changes with write_file/create_file (or output complete files in fenced code blocks), then end your reply with FEEDBACK:',
              });
              continue;
            }
            enqueue({ type: 'error', error: 'AI model returned an empty response. Please try again or switch to a different model.' });
            await updateRunLog(runLogId, { status: 'failed', error_message: 'Model returned an empty response.', rounds: turn });
            await notifyRun('run_failed', 'Agent run failed', 'The model returned an empty response.');
            break;
          }
          if (isWorker) emptyReplies = 0;

          if (isWorker) {
            // Auto-stage any fenced code blocks the worker emitted (used when tool calls are unavailable),
            // then flush them together with any staged tool writes in one commit.
            if (finalContent.includes('```')) {
              enqueue({ type: 'tool_call', tool: 'auto_commit_parser', args: { status: 'scanning code blocks' }, id: 'auto_commit' });
              const stagedFiles = await parseAndAutoStageCodeBlocks(finalContent, stageWrite);
              if (stagedFiles.length > 0) {
                enqueue({
                  type: 'tool_result',
                  tool: 'auto_commit_parser',
                  id: 'auto_commit',
                  result: `Staged ${stagedFiles.length} file(s) from code blocks: ${stagedFiles.join(', ')}`,
                });
              } else {
                enqueue({
                  type: 'tool_result',
                  tool: 'auto_commit_parser',
                  id: 'auto_commit',
                  result: 'No commitable file blocks found.',
                });
              }

            }

            // Split the worker's reply into FEEDBACK + proposed TASKS list, and hand
            // the task list to the orchestrator to keep for prompting future tasks.
            const parsed = parseWorkerFeedback(finalContent);
            const feedback = parsed.feedback || finalContent;
            if (parsed.tasks.length > 0) {
              // Supplement pendingTasks with newly discovered tasks instead of wiping the user's plan
              const existingSet = new Set(pendingTasks.map((t) => t.toLowerCase().trim()));
              const newTasks = parsed.tasks.filter((t) => !existingSet.has(t.toLowerCase().trim()));
              pendingTasks.push(...newTasks);
              if (pendingTasks.length > totalPlanTasks) {
                totalPlanTasks = pendingTasks.length + currentTaskIndex;
              }
              taskSet = [];
            }
            const handoff =
              parsed.tasks.length > 0
                ? `${feedback}\n\nTASKS:\n${parsed.tasks.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
                : feedback;
            // The worker's report is input to the orchestrator, so it is stored as a user message.
            // That keeps every orchestrator request ending with a user turn.
            history.push({ role: 'user', content: `WORKER REPORT:\n${handoff}` });
            await streamWords(feedback);

            enqueue({
              type: 'task_completed',
              taskIndex: currentTaskIndex,
              totalTasks: totalPlanTasks || currentTaskIndex,
              feedback,
            });

            // Move directly to the next approved step without giving the Orchestrator a chance to
            // declare DONE early.
            const nextDirectTask = pendingTasks.shift() || taskSet.shift();
            if (nextDirectTask) {
              assignToWorker(nextDirectTask);
              continue;
            }

            // Nothing was written yet: do NOT return control to the orchestrator. Make the worker implement now.
            if (changedPaths.size === 0 && forcedAssignments < 6) {
              forcedAssignments++;
              const fallbackTask = preloadedPlanTasks[currentTaskIndex] || lastUserPrompt;
              assignToWorker(`IMPLEMENT NOW - You have read and inspected the codebase. Now modify or create the necessary files with write_file/create_file. Task: ${fallbackTask}`);
              continue;
            }

            role = 'orchestrator';
            continue;
          }

          // ── Orchestrator turn: decide the next task ────────────────────────────
          const decision = parseOrchestratorDecision(finalContent);
          history.push({ role: 'assistant', content: finalContent });
          await streamWords(finalContent);

          const takeNextPending = (): string => pendingTasks.shift() || taskSet.shift() || '';

          // The run is not "done" if nothing was ever written or approved steps remain. Force an implementation task instead.
          const forceImplementIfNeeded = (): boolean => {
            const remaining = pendingTasks.length + taskSet.length;
            if (changedPaths.size === 0 || remaining > 0) {
              if (forcedAssignments < 6) {
                forcedAssignments++;
                const next = takeNextPending() || lastUserPrompt;
                assignToWorker(`IMPLEMENT NOW - You have enough context. Modify/create the necessary files now with write_file/create_file. Task: ${next}`);
                return true;
              }
            }
            return false;
          };

          if (decision.type === 'done') {
            if (forceImplementIfNeeded()) continue;
            await completeRun(decision.value || finalContent);
            break;
          }

          let nextTask = '';
          if (decision.type === 'task' && decision.value) {
            nextTask = decision.value;
          } else if (decision.type === 'plan' && decision.tasks && decision.tasks.length > 0) {
            pendingTasks = [...decision.tasks];
            totalPlanTasks = pendingTasks.length + currentTaskIndex;
            nextTask = pendingTasks.shift() || '';
          } else {
            nextTask = takeNextPending();
            if (!nextTask) {
              if (forceImplementIfNeeded()) continue;
              await completeRun(decision.value || finalContent);
              break;
            }
          }
          if (!nextTask) {
            nextTask = takeNextPending() || lastUserPrompt;
          }

          assignToWorker(nextTask);
          continue;
        }

        // Any path that leaves the loop early (model error, empty reply, cancel excluded) still commits what was staged.
        if (!input.signal?.aborted) await flushStagedWrites('agent run ended');

        if (turn >= MAX_ROUNDS) {
          if (changedPaths.size > 0) {
            await completeRun('Completed assigned implementation tasks within serverless budget. Changes are committed to the agent branch.');
          } else {
            // The approved plan stays approved. Resuming runs the steps that are still left.
            const remainingTaskList = pendingTasks.length > 0 ? pendingTasks : taskSet;
            const resumeSteps = (remainingTaskList.length > 0 ? remainingTaskList : approvedPlan.steps).slice(0, 12);

            const notice = `Execution turn limit reached (${turn} turns). Context and analysis have been preserved. You can continue the approved plan with 1 tap.`;
            await streamWords(`\n\n${notice}`);
            enqueue({
              type: 'turn_limit_reached',
              content: notice,
              canResume: true,
              suggestedPrompt: 'Continue the approved plan.',
              pendingTasks: resumeSteps,
              rounds: turn,
            });
            await updateRunLog(runLogId, {
              status: 'turn_limit_reached',
              completion_summary: notice,
              rounds: turn,
              agent_branch: activeBranch,
            });
            await finalizeDone(notice);
            await notifyRun('attention', 'Agent needs you', 'Turn limit reached. Open GoCodar to continue the run.');
          }
        }
      } catch (err: any) {
        enqueue({ type: 'error', error: err?.message || 'Agent stream failed.' });
        await updateRunLog(runLogId, { status: 'failed', error_message: String(err?.message || err).slice(0, 2000) });
        await notifyRun('run_failed', 'Agent run failed', 'Something stopped the run. Open GoCodar to see why.');
      } finally {
        // stream finished
      }
}
