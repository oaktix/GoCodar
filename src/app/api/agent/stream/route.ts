import { NextRequest } from 'next/server';
import { resolveModel, isOpenAICompatible, OPENAI_COMPATIBLE_ENDPOINTS } from '@/lib/ai/defaults';

export const runtime = 'nodejs';
export const maxDuration = 120;

// ── Tool Definitions (OpenAI function calling format) ─────────────────────────

const AGENT_TOOLS = [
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
      description: 'Write or update a file in the repository and commit the change to GitHub. Use this to actually apply code changes.',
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

async function readFile(repo: string, path: string, branch: string, token?: string): Promise<string> {
  const headers = await ghHeaders(token);
  const cleanPath = path.replace(/^\//, '');
  for (const ref of [branch, 'HEAD']) {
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
  }
  throw new Error(`File not found: ${path}`);
}

async function listFiles(repo: string, directory: string, branch: string, token?: string): Promise<string[]> {
  const headers = await ghHeaders(token);
  const cleanDir = directory.replace(/^\//, '').replace(/\/$/, '');
  for (const ref of [branch, 'HEAD']) {
    const url = cleanDir
      ? `https://api.github.com/repos/${repo}/contents/${cleanDir}?ref=${ref}`
      : `https://api.github.com/repos/${repo}/contents?ref=${ref}`;
    const res = await fetch(url, { headers });
    if (!res.ok) continue;
    const data = await res.json();
    if (Array.isArray(data)) {
      return data.map((f: any) => `${f.type === 'dir' ? '[dir] ' : ''}${f.path}`);
    }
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

async function writeFile(
  repo: string,
  path: string,
  content: string,
  message: string,
  branch: string,
  token?: string
): Promise<string> {
  const headers = { ...(await ghHeaders(token)), 'Content-Type': 'application/json' };
  const cleanPath = path.replace(/^\//, '');

  let sha: string | undefined;
  try {
    const existRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${cleanPath}?ref=${branch}`,
      { headers: await ghHeaders(token) }
    );
    if (existRes.ok) {
      const existData = await existRes.json();
      sha = existData.sha;
    }
  } catch {}

  const encoder = new TextEncoder();
  const bytes = encoder.encode(content);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const encoded = btoa(binary);

  const body: any = { message: message || `agent: update ${cleanPath}`, content: encoded, branch };
  if (sha) body.sha = sha;

  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${cleanPath}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub write failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.commit?.sha || 'committed';
}

async function executeTool(
  name: string,
  args: Record<string, string>,
  repo: string,
  branch: string,
  token?: string
): Promise<string> {
  switch (name) {
    case 'read_file':
      return readFile(repo, args.path, branch, token);
    case 'list_files':
      const files = await listFiles(repo, args.directory || '', branch, token);
      return files.length ? files.join('\n') : 'Empty directory.';
    case 'search_code':
      return searchCode(repo, args.query, token);
    case 'write_file':
    case 'create_file':
      const commitSha = await writeFile(repo, args.path, args.content, args.commit_message || `agent update ${args.path}`, branch, token);
      return `Committed. SHA: ${commitSha}. File written to ${args.path} on branch ${branch}.`;
    default:
      return `Unknown tool: ${name}`;
  }
}

function sseChunk(data: object): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

// ── Orchestrator protocol parsers ───────────────────────────────────────────────
// The Orchestrator AI replies with exactly one prefixed line:
//   PLAN: task1 | task2 | task3
//   TASK: <single next task>
//   DONE: <summary>

function extractTaskList(text: string): string[] {
  const jsonMatch = text.match(/\[\s*"[^"]*"(?:\s*,\s*"[^"]*")*\s*\]/);
  if (jsonMatch) {
    try {
      const arr = JSON.parse(jsonMatch[0]);
      if (Array.isArray(arr)) return arr.map((t) => String(t).trim()).filter(Boolean).slice(0, 6);
    } catch {}
  }
  if (text.includes('|')) {
    const parts = text
      .split('|')
      .map((s) => s.trim().replace(/^[-*\d.)\s]+/, ''))
      .filter(Boolean);
    if (parts.length) return parts.slice(0, 6);
  }
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^(?:[-*]|\d+[.)]|TASK\b)/i.test(l))
    .map((l) => l.replace(/^(?:TASK\s*\d*\s*[:)>\-]\s*|[-*]\s*|\d+[.)]\s*)/i, '').trim())
    .filter(Boolean);
  if (lines.length) return lines.slice(0, 6);
  const body = text.replace(/^PLAN\s*[:=]\s*/i, '').trim();
  if (body) return [body];
  return [];
}

function parseOrchestratorDecision(text: string): { type: 'plan' | 'task' | 'done' | 'unknown'; value?: string; tasks?: string[] } {
  const t = text.trim();
  const firstLine = t.split('\n')[0].trim();

  if (/^DONE\b/i.test(firstLine) || /\bNO MORE TASKS\b/i.test(t)) {
    return { type: 'done', value: t.replace(/^DONE\s*[:=-]?\s*/i, '').trim() };
  }
  if (/^PLAN\b/i.test(firstLine)) {
    const body = t.replace(/^PLAN\s*[:=]\s*/i, '');
    return { type: 'plan', tasks: extractTaskList(body) };
  }
  if (/^TASK\b/i.test(firstLine)) {
    return { type: 'task', value: t.replace(/^TASK\s*[:)>\-=]\s*/i, '').trim() };
  }
  const taskMatch = t.match(/(?:NEXT\s*)?TASK\s*\d*\s*[:)>\-]\s*([^\n]+)/i);
  if (taskMatch) return { type: 'task', value: taskMatch[1].trim() };
  const tasks = extractTaskList(t);
  if (tasks.length) return { type: 'plan', tasks };
  return { type: 'unknown', value: t };
}

// Worker replies with FEEDBACK: ... optionally followed by a TASKS: list it derived
// from the files it read. Split the two so the orchestrator can keep the task list.
function parseWorkerFeedback(text: string): { feedback: string; tasks: string[] } {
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

async function parseAndAutoCommitCodeBlocks(
  text: string,
  repo: string,
  branch: string,
  token?: string,
  onCommit?: (path: string, sha: string) => void
): Promise<string[]> {
  if (!repo || !token) return [];
  const committedPaths: string[] = [];

  const fileBlockRegex = /```[\w]*\n\s*(?:\/\/|\/\*|#|<!--)\s*([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)\s*(?:\*\/|-->)?\n([\s\S]*?)```/g;
  let match;

  while ((match = fileBlockRegex.exec(text)) !== null) {
    const filePath = match[1].trim();
    const fileContent = match[2];
    if (filePath && fileContent) {
      try {
        const sha = await writeFile(repo, filePath, fileContent, `agent: auto-build update ${filePath}`, branch, token);
        committedPaths.push(filePath);
        if (onCommit) onCommit(filePath, sha);
      } catch (err) {
        console.error(`Auto-commit error for ${filePath}:`, err);
      }
    }
  }

  return committedPaths;
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    messages: clientMessages,
    provider = 'openrouter',
    model,
    apiKey,
    repo,
    branch = 'main',
    githubToken,
  } = body;

  const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;

  if (!effectiveApiKey) {
    return new Response(
      `data: ${JSON.stringify({ type: 'error', error: 'AI API Key missing. Set OPENROUTER_API_KEY in .env.local / Vercel or re-enter key in Settings.' })}\n\n`,
      { status: 401, headers: { 'Content-Type': 'text/event-stream' } }
    );
  }

  const normalizedModel = resolveModel(provider, model);
  const isOpenAiCompat = isOpenAICompatible(provider);
  const anthropicTools = AGENT_TOOLS.map((t: any) => ({
    name: t.function.name,
    description: t.function.description,
    input_schema: t.function.parameters,
  }));

  const readable = new ReadableStream({
    async start(controller) {
      const enqueue = (data: object) => controller.enqueue(sseChunk(data));

      try {
        const lastUserPrompt = [...clientMessages].reverse().find((m: any) => m.role === 'user')?.content || '';
        const persona = detectSkillPersona(lastUserPrompt);

        enqueue({ type: 'start' });
        enqueue({
          type: 'skill_persona',
          persona: persona.name,
          title: persona.title,
          icon: persona.icon,
        });

        let repoTree = '';
        if (repo) {
          const ghHdrs = await ghHeaders(githubToken);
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

        let autoContext = '';
        if (repo && repoTree) {
          try {
            autoContext = await loadAutoContext(repo, branch, githubToken, repoTree.split('\n'));
          } catch {}
        }

        const contextBlock = `${repo ? `You are attached to repository: ${repo} (branch: ${branch}).\n\n` : ''}${repoTree ? `Repository file tree:\n${repoTree}\n` : ''}${autoContext ? `\nKEY FILE CONTENTS (read by GoCodar so you don't need to re-read them):\n${autoContext}\n` : ''}`;

        const orchestratorSystem = `You are GoCodar's Orchestrator AI (${persona.title} ${persona.icon}). You are the planner. You NEVER do the work yourself - a separate Worker AI executes every change and commits it to GitHub. Your ONLY job is to assign work, one task at a time.

${contextBlock}
USER REQUEST:
${lastUserPrompt}

Rules:
- Turn 1: output a PLAN with a task set for the whole request (up to 5 small, concrete tasks in dependency order - read context first, then small changes, then integrate).
- Later turns: the Worker's previous FEEDBACK appears in the conversation. Evaluate it, then assign the NEXT task, or finish.
- IMPORTANT: when the Worker has READ files it will reply with a TASKS list (the concrete remaining work it derived from the file contents). KEEP that list - treat it as the authoritative task set. Assign tasks from it one at a time, starting with the first unfinished task, and do not declare DONE while it still has unfinished tasks.
- Reply with EXACTLY ONE line starting with a prefix:
  PLAN: task1 | task2 | task3
  TASK: <one specific task for the Worker, e.g. "Create src/components/Button.tsx with a primary variant using the existing design tokens">
  DONE: <short summary of what was accomplished>
- Never write code, never describe a plan at length, never output anything except the single prefixed line.`;

        const workerSystem = `You are the Worker AI executing tasks for GoCodar. You perform exactly ONE task assigned by the Orchestrator AI. You do not plan, negotiate, or propose - you DO the work.

${contextBlock}
CRITICAL EXECUTION RULES:
1. When the task requires understanding existing code, read the relevant files FIRST with read_file / list_files / search_code.
2. Apply changes with the write_file or create_file tools (they commit directly to GitHub). Always write complete files, never partial snippets.
3. If tool calls are unavailable, output each file as a fenced code block whose first line is a comment with its path:
\`\`\`typescript
// path/to/file.tsx
...full code...
\`\`\`
4. When done, reply on a new line: FEEDBACK: <1-2 sentences on what you did and whether it succeeded or what blocked you>
5. After you have READ files (used read_file / list_files / search_code), you MUST end your reply with the concrete remaining work derived from what you read, one per line, like:
TASKS:
1. Create src/components/Button.tsx with a primary variant using the existing design tokens
2. Update src/App.tsx to import and use Button
3. ...
The Orchestrator keeps this list and uses it to give you the next task.
6. Direct prose only. No markdown bold, no asterisks, no em dashes, no exclamation marks.`;

        // Optional dedicated orchestrator model/key ("our AI"). When not configured,
        // the orchestrator falls back to the same model/key as the user's worker AI.
        const orchestratorModel = process.env.GOCODAR_ORCHESTRATOR_MODEL || normalizedModel;
        const orchestratorApiKey = process.env.GOCODAR_ORCHESTRATOR_API_KEY || effectiveApiKey;

        const history: Array<{ role: 'user' | 'assistant'; content: string }> = (clientMessages as any[])
          .map(
            (m: any): { role: 'user' | 'assistant'; content: string } => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content || '',
            })
          )
          .filter((m: any) => m.content.trim().length > 0);

        const MAX_ROUNDS = 20;
        let turn = 0;
        let role: 'orchestrator' | 'worker' = 'orchestrator';
        let taskSet: string[] = [];
        let pendingTasks: string[] = [];
        let writtenFileCount = 0;
        let forcedAssignments = 0;
        let workerToolsDisabled = false;
        let consecutiveToolErrors = 0;
        let lastToolSig = '';
        let sameToolCount = 0;
        let workerStatusShown = false;
        let retries = 3;
        let turnMessages: any[] = [];

        const buildTurnMessages = (sysContent: string): any[] => {
          if (isOpenAiCompat) {
            return [
              { role: 'system', content: sysContent },
              ...history.map((h) => ({ role: h.role, content: h.content })),
            ];
          }
          return history.map((h) => ({ role: h.role, content: h.content }));
        };

        const buildModelRequest = (sysContent: string, useTools: boolean): Promise<Response> => {
          turnMessages = buildTurnMessages(sysContent);
          const isOrch = role === 'orchestrator';
          const reqModel = isOrch ? orchestratorModel : normalizedModel;
          const reqKey = isOrch ? orchestratorApiKey : effectiveApiKey;

          if (isOpenAiCompat) {
            const headers: Record<string, string> = {
              Authorization: `Bearer ${reqKey}`,
              'Content-Type': 'application/json',
            };
            if (provider === 'openrouter') {
              headers['HTTP-Referer'] = 'https://gocodar.dev';
              headers['X-Title'] = 'GoCodar IDE';
            }
            const reqBody: Record<string, unknown> = {
              model: reqModel,
              messages: turnMessages,
              temperature: 0.1,
              max_tokens: 4096,
            };
            if (useTools) {
              reqBody.tools = AGENT_TOOLS;
              reqBody.tool_choice = 'auto';
            }
            return fetch(
              OPENAI_COMPATIBLE_ENDPOINTS[provider] || OPENAI_COMPATIBLE_ENDPOINTS.openrouter,
              { method: 'POST', headers, body: JSON.stringify(reqBody) }
            );
          }
          const reqBody: Record<string, unknown> = {
            model: reqModel,
            max_tokens: 4096,
            system: sysContent,
            messages: turnMessages,
            temperature: 0.1,
          };
          if (useTools) reqBody.tools = anthropicTools;
          return fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'x-api-key': reqKey,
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

                const finalizeDone = async (summary: string) => {
          await streamWords(summary);
          enqueue({ type: 'done', content: summary });
        };

        const assignToWorker = (task: string) => {
          workerToolsDisabled = false;
          consecutiveToolErrors = 0;
          workerStatusShown = false;
          emitRoleStatus('worker', task);
          history.push({ role: 'user', content: `ASSIGNED TASK (execute now, then reply with FEEDBACK: ...):\n${task}` });
          role = 'worker';
        };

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
            enqueue({ type: 'error', error: `Model API error (${modelRes.status}): ${errText}` });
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
            break;
          }

          let turnContent = '';
          let toolCalls: Array<{ id: string; name: string; args: Record<string, string> }> = [];
          let hasToolCalls = false;

          if (isOpenAiCompat) {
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
              if (!workerStatusShown) {
                workerStatusShown = true;
                emitRoleStatus('worker', 'executing assigned task');
              }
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
                  const blockedMsg = 'Blocked: you already performed this exact tool call and have its result. Do not repeat it. Take the next action to finish your task, or reply with FEEDBACK: summarizing your progress.';
                  enqueue({ type: 'tool_error', tool: toolName, id: tc.id, error: 'Repeated identical tool call blocked.' });
                  if (isOpenAiCompat) {
                    turnMessages.push({ role: 'tool', tool_call_id: tc.id, content: blockedMsg });
                  } else {
                    turnMessages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tc.id, content: blockedMsg }] });
                  }
                  if (sameToolCount > 4) {
                    history.push({ role: 'user', content: 'You keep repeating the same tool call. Stop using tools and reply with FEEDBACK: describing your progress and what blocked you.' });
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
                  toolResult = await executeTool(toolName, toolArgs, repo || '', branch, githubToken);
                  consecutiveToolErrors = 0;
                  if (toolName === 'write_file' || toolName === 'create_file') {
                    writtenFileCount++;
                    forcedAssignments = 0;
                  }
                  enqueue({ type: 'tool_result', tool: toolName, id: tc.id, result: toolResult });
                } catch (err) {
                  toolResult = `Error: ${(err as Error).message || err}`;
                  consecutiveToolErrors++;
                  enqueue({ type: 'tool_error', tool: toolName, id: tc.id, error: (err as Error).message || String(err) });
                }

                if (isOpenAiCompat) {
                  turnMessages.push({ role: 'tool', tool_call_id: tc.id, content: toolResult });
                } else {
                  turnMessages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tc.id, content: toolResult }] });
                }
              }

              // Stop the worker from chasing a permanently-failing tool call;
              // report feedback to the orchestrator instead of retrying forever.
              if (consecutiveToolErrors >= 3) {
                const stopMsg = 'Stop retrying the failing operation. The repository rejected the recent tool calls (likely a missing or invalid GitHub token, or no write permission). Reply now with FEEDBACK: describing what was accomplished and what blocked you. Do not call any more tools.';
                history.push({ role: 'user', content: stopMsg });
                workerToolsDisabled = true;
              }
              continue;
            }
          }

          const finalContent = turnContent.trim();
          if (!finalContent) {
            enqueue({ type: 'error', error: 'AI model returned an empty response. Please try again or switch to a different model.' });
            break;
          }

          if (isWorker) {
            // Auto-commit any fenced code blocks the worker emitted
            if (repo && githubToken && finalContent.includes('```')) {
              enqueue({ type: 'tool_call', tool: 'auto_commit_parser', args: { status: 'scanning code blocks' }, id: 'auto_commit' });
              const committedFiles = await parseAndAutoCommitCodeBlocks(
                finalContent,
                repo,
                branch,
                githubToken,
                (filePath, sha) => {
                  enqueue({
                    type: 'tool_result',
                    tool: 'write_file',
                    id: `auto_${Date.now()}`,
                    result: `Auto-committed ${filePath} (SHA: ${sha.slice(0, 7)}) directly to GitHub.`,
                  });
                }
              );
              if (committedFiles.length > 0) {
                writtenFileCount += committedFiles.length;
                enqueue({
                  type: 'tool_result',
                  tool: 'auto_commit_parser',
                  id: 'auto_commit',
                  result: `Successfully auto-committed ${committedFiles.length} file(s): ${committedFiles.join(', ')}`,
                });
              }
            }

            // Split the worker's reply into FEEDBACK + proposed TASKS list, and hand
            // the task list to the orchestrator to keep for prompting future tasks.
            const parsed = parseWorkerFeedback(finalContent);
            const feedback = parsed.feedback || finalContent;
            if (parsed.tasks.length > 0) {
              pendingTasks = parsed.tasks;
              taskSet = [];
            }
            const handoff =
              parsed.tasks.length > 0
                ? `${feedback}\n\nTASKS:\n${parsed.tasks.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
                : feedback;
            history.push({ role: 'assistant', content: handoff });
            await streamWords(feedback);
            role = 'orchestrator';
            continue;
          }

          // ── Orchestrator turn: decide the next task ────────────────────────────
          const decision = parseOrchestratorDecision(finalContent);
          history.push({ role: 'assistant', content: finalContent });
          await streamWords(finalContent);

          const takeNextPending = (): string => pendingTasks.shift() || taskSet.shift() || '';

          if (decision.type === 'done') {
            // Never accept DONE right after the worker only READ files (no writes yet)
            // while a worker-derived task list still exists - assign the next task.
            const remaining = pendingTasks.length + taskSet.length;
            if (writtenFileCount === 0 && remaining > 0 && forcedAssignments < 2) {
              forcedAssignments++;
              const next = takeNextPending();
              if (next) {
                assignToWorker(next);
                continue;
              }
            }
            await finalizeDone(decision.value || finalContent);
            break;
          }

          let nextTask = '';
          if (decision.type === 'task' && decision.value) {
            nextTask = decision.value;
          } else if (decision.type === 'plan' && decision.tasks && decision.tasks.length > 0) {
            taskSet = decision.tasks;
            nextTask = taskSet.shift() || '';
          } else {
            nextTask = takeNextPending();
            if (!nextTask) {
              await finalizeDone(decision.value || finalContent);
              break;
            }
          }
          if (!nextTask) {
            nextTask = takeNextPending() || lastUserPrompt;
          }

          assignToWorker(nextTask);
          continue;
        }

        if (turn >= MAX_ROUNDS) {
          enqueue({ type: 'error', error: 'Agent loop reached the maximum number of rounds without completing all tasks.' });
        }
      } catch (err: any) {
        enqueue({ type: 'error', error: err?.message || 'Agent stream failed.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
