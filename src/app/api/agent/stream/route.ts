import { NextRequest } from 'next/server';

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

function normalizeModel(provider: string, model?: string): string {
  const envModel = process.env.OPENROUTER_MODEL || process.env.NEXT_PUBLIC_OPENROUTER_MODEL;
  let m = model || envModel || '';

  if (provider === 'openrouter') {
    if (!m || m === 'claude-3.5-sonnet') return envModel || 'anthropic/claude-3.5-sonnet';
    if (!m.includes('/')) {
      if (m.startsWith('gpt')) return `openai/${m}`;
      if (m.startsWith('claude')) return `anthropic/${m}`;
      if (m.startsWith('gemini')) return `google/${m}`;
      if (m.startsWith('llama')) return `meta-llama/${m}`;
      if (m.startsWith('deepseek')) return `deepseek/${m}`;
    }
    return m;
  }
  if (provider === 'openai') return m.replace(/^openai\//, '') || 'gpt-4o';
  if (provider === 'anthropic') {
    m = m.replace(/^anthropic\//, '') || 'claude-3-5-sonnet-20241022';
    if (m === 'claude-3-5-sonnet') return 'claude-3-5-sonnet-20241022';
    return m;
  }
  if (provider === 'gemini') return m.replace(/^google\//, '') || 'gemini-1.5-pro-latest';
  return m;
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

  const normalizedModel = normalizeModel(provider, model);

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

        const systemPrompt = {
          role: 'system',
          content: `You are GoCodar AI operating as ${persona.title} (${persona.icon}). You are attached to repository: ${repo || 'none'} (branch: ${branch}).

${repoTree ? `Repository file tree:\n${repoTree}\n` : ''}

CRITICAL EXECUTION RULES:
1. When asked to build or modify code, DO NOT return plain text conversational answers describing your plan.
2. YOU MUST USE THE write_file OR create_file TOOLS TO WRITE AND COMMIT THE CHANGES DIRECTLY TO GITHUB.
3. If tool calls are unavailable, output code in a fenced code block starting with a comment specifying the file path:
\`\`\`typescript
// path/to/file.tsx
...full updated code...
\`\`\`
4. Direct prose only. No markdown bold, no asterisks, no em dashes, no exclamation marks.`,
        };

        const messages: any[] = [
          systemPrompt,
          ...clientMessages.map((m: any) => ({
            role: m.role,
            content: m.content,
          })),
        ];

        const MAX_ROUNDS = 8;
        let round = 0;

        while (round < MAX_ROUNDS) {
          round++;

          const modelRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${effectiveApiKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'https://gocodar.dev',
              'X-Title': 'GoCodar IDE',
            },
            body: JSON.stringify({
              model: normalizedModel,
              messages,
              tools: AGENT_TOOLS,
              tool_choice: 'auto',
              temperature: 0.1,
              max_tokens: 4096,
            }),
          });

          if (!modelRes.ok) {
            const errText = await modelRes.text();
            enqueue({ type: 'error', error: `Model API error (${modelRes.status}): ${errText}` });
            break;
          }

          const modelData = await modelRes.json();
          const choice = modelData.choices?.[0];

          if (!choice) {
            enqueue({ type: 'error', error: 'No response choice returned from AI model.' });
            break;
          }

          const message = choice.message;
          messages.push(message);

          if (choice.finish_reason === 'tool_calls' || (message.tool_calls && message.tool_calls.length > 0)) {
            const toolCalls = message.tool_calls as Array<{
              id: string;
              function: { name: string; arguments: string };
            }>;

            for (const tc of toolCalls) {
              const toolName = tc.function.name;
              let toolArgs: Record<string, string> = {};
              try {
                toolArgs = JSON.parse(tc.function.arguments);
              } catch {}

              const updatedPersona = detectSkillPersona(lastUserPrompt, toolArgs.path);
              enqueue({
                type: 'skill_persona',
                persona: updatedPersona.name,
                title: updatedPersona.title,
                icon: updatedPersona.icon,
              });

              enqueue({
                type: 'tool_call',
                tool: toolName,
                args: toolArgs,
                id: tc.id,
              });

              let toolResult = '';
              try {
                toolResult = await executeTool(toolName, toolArgs, repo || '', branch, githubToken);
                enqueue({
                  type: 'tool_result',
                  tool: toolName,
                  id: tc.id,
                  result: toolResult,
                });
              } catch (err: any) {
                toolResult = `Error: ${err.message}`;
                enqueue({
                  type: 'tool_error',
                  tool: toolName,
                  id: tc.id,
                  error: err.message,
                });
              }

              messages.push({
                role: 'tool',
                tool_call_id: tc.id,
                content: toolResult,
              });
            }

            continue;
          }

          const finalContent = message.content || '';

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
              enqueue({
                type: 'tool_result',
                tool: 'auto_commit_parser',
                id: 'auto_commit',
                result: `Successfully auto-committed ${committedFiles.length} file(s): ${committedFiles.join(', ')}`,
              });
            }
          }

          const words = finalContent.split(' ');
          let streamed = '';
          for (const word of words) {
            streamed += (streamed ? ' ' : '') + word;
            enqueue({ type: 'chunk', content: (streamed ? ' ' : '') + word });
            await new Promise((r) => setTimeout(r, 6));
          }

          enqueue({ type: 'done', content: finalContent });
          break;
        }

        if (round >= MAX_ROUNDS) {
          enqueue({ type: 'error', error: 'Agent reached maximum tool execution rounds.' });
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
