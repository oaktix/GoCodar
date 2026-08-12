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
      description: 'Write or update a file in the repository and commit the change to GitHub. Use this to actually apply code changes - do not just suggest, use this tool.',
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

// ── GitHub helpers ─────────────────────────────────────────────────────────────

async function ghHeaders(token?: string): Promise<Record<string, string>> {
  const h: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function readFile(repo: string, path: string, branch: string, token?: string): Promise<string> {
  const headers = await ghHeaders(token);
  const cleanPath = path.replace(/^\//, '');
  // Try branch, then HEAD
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

  // Get existing SHA if file exists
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

  const body: any = { message, content: encoded, branch };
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

// ── Execute a single tool call ────────────────────────────────────────────────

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
      const commitSha = await writeFile(repo, args.path, args.content, args.commit_message, branch, token);
      return `Committed. SHA: ${commitSha}. File written to ${args.path} on branch ${branch}.`;

    default:
      return `Unknown tool: ${name}`;
  }
}

// ── SSE helpers ───────────────────────────────────────────────────────────────

function sseChunk(data: object): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

// ── Model normalization ───────────────────────────────────────────────────────

function normalizeModel(provider: string, model: string): string {
  let m = model || '';
  if (provider === 'openrouter') {
    if (!m || m === 'claude-3.5-sonnet') return 'anthropic/claude-3.5-sonnet';
    if (!m.includes('/')) {
      if (m.startsWith('gpt')) return `openai/${m}`;
      if (m.startsWith('claude')) return `anthropic/${m}`;
      if (m.startsWith('gemini')) return `google/${m}`;
      if (m.startsWith('llama')) return `meta-llama/${m}`;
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

// ── OpenRouter API call with tool support ─────────────────────────────────────

async function callModelWithTools(
  apiKey: string,
  model: string,
  messages: any[],
  tools: any[],
  stream: boolean
): Promise<Response> {
  return fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://gocodar.dev',
      'X-Title': 'GoCodar IDE',
    },
    body: JSON.stringify({
      model,
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.2,
      max_tokens: 4096,
      stream,
    }),
  });
}

// ── Streaming POST handler ────────────────────────────────────────────────────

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

  if (!apiKey) {
    return new Response(
      `data: ${JSON.stringify({ type: 'error', error: 'AI API Key missing. Re-enter key in Settings.' })}\n\n`,
      { status: 401, headers: { 'Content-Type': 'text/event-stream' } }
    );
  }

  const normalizedModel = normalizeModel(provider, model);

  const readable = new ReadableStream({
    async start(controller) {
      const enqueue = (data: object) => controller.enqueue(sseChunk(data));

      try {
        // Build repo tree context for the system prompt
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
          content: `You are GoCodar AI, an autonomous software engineering agent working directly on the user's live GitHub repository.

Connected repository: ${repo || 'none'}
Active branch: ${branch}
${repoTree ? `\nRepository file tree:\n${repoTree}\n` : ''}

You have tools to read files, list directories, search code, and write files (which commits directly to GitHub). Use them. When the user asks you to build, fix, or change something:
1. Read the relevant files first.
2. Make the changes using write_file or create_file.
3. Confirm what you committed.

Do not list what you are going to do - just do it. Do not ask for confirmation before taking action. Never say "I would suggest" or "you could". Execute directly.

Output rules:
- No markdown bold (**text**), no asterisks, no em dashes, no exclamation marks.
- Plain prose or code blocks only.
- Be direct and terse.`,
        };

        // Build messages array with full history
        const messages: any[] = [
          systemPrompt,
          ...clientMessages.map((m: any) => ({
            role: m.role,
            content: m.content,
          })),
        ];

        enqueue({ type: 'start' });

        // ── Agentic loop ───────────────────────────────────────────────────────
        const MAX_ROUNDS = 10;
        let round = 0;

        while (round < MAX_ROUNDS) {
          round++;

          // Call model (non-streaming for tool calls so we can parse them cleanly)
          const modelRes = await callModelWithTools(apiKey, normalizedModel, messages, AGENT_TOOLS, false);

          if (!modelRes.ok) {
            const errText = await modelRes.text();
            enqueue({ type: 'error', error: `Model error (${modelRes.status}): ${errText}` });
            break;
          }

          const modelData = await modelRes.json();
          const choice = modelData.choices?.[0];

          if (!choice) {
            enqueue({ type: 'error', error: 'No response from model.' });
            break;
          }

          const message = choice.message;
          messages.push(message);

          // ── Check for tool calls ───────────────────────────────────────────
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

              // Stream tool call event to client
              enqueue({
                type: 'tool_call',
                tool: toolName,
                args: toolArgs,
                id: tc.id,
              });

              // Execute tool
              let toolResult = '';
              let toolError = false;
              try {
                toolResult = await executeTool(toolName, toolArgs, repo || '', branch, githubToken);
                enqueue({
                  type: 'tool_result',
                  tool: toolName,
                  id: tc.id,
                  result: toolResult.slice(0, 500), // send preview to UI
                });
              } catch (err: any) {
                toolResult = `Error: ${err.message}`;
                toolError = true;
                enqueue({
                  type: 'tool_error',
                  tool: toolName,
                  id: tc.id,
                  error: err.message,
                });
              }

              // Add tool result back to messages
              messages.push({
                role: 'tool',
                tool_call_id: tc.id,
                content: toolResult,
              });
            }

            // Continue loop - model will now synthesize based on tool results
            continue;
          }

          // ── No tool calls - final text response ────────────────────────────
          const finalContent = message.content || '';

          // Stream the final text content token-by-token (simulate streaming)
          const words = finalContent.split(' ');
          let streamed = '';
          for (const word of words) {
            streamed += (streamed ? ' ' : '') + word;
            enqueue({ type: 'chunk', content: (streamed ? ' ' : '') + word });
            // Small delay to give streaming feel
            await new Promise((r) => setTimeout(r, 8));
          }

          enqueue({ type: 'done', content: finalContent });
          break;
        }

        if (round >= MAX_ROUNDS) {
          enqueue({ type: 'error', error: 'Agent reached maximum tool call rounds.' });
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
