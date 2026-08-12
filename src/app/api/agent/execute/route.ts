import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the full content of a file in the repository.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path relative to repo root' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Write or update a file in the repository and commit.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path relative to repo root' },
          content: { type: 'string', description: 'Complete file content' },
          commit_message: { type: 'string', description: 'Git commit message' },
        },
        required: ['path', 'content', 'commit_message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create a new file in the repository.',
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

function normalizeModel(provider: string, model?: string): string {
  const m = model || '';
  if (provider === 'openrouter') {
    if (!m || m === 'claude-3.5-sonnet') return 'anthropic/claude-3.5-sonnet';
    if (!m.includes('/')) {
      if (m.startsWith('gpt')) return `openai/${m}`;
      if (m.startsWith('claude')) return `anthropic/${m}`;
      if (m.startsWith('gemini')) return `google/${m}`;
    }
    return m;
  }
  if (provider === 'openai') return m.replace(/^openai\//, '') || 'gpt-4o';
  if (provider === 'anthropic') return m.replace(/^anthropic\//, '') || 'claude-3-5-sonnet-20241022';
  return m;
}

async function getRepoTree(repo: string, branch: string, token?: string): Promise<string> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers });
  if (!res.ok) return '';
  
  const data = await res.json();
  if (data.tree && Array.isArray(data.tree)) {
    return data.tree.filter((f: any) => f.type === 'blob').map((f: any) => f.path).slice(0, 200).join('\n');
  }
  return '';
}

async function writeFile(repo: string, path: string, content: string, message: string, branch: string, token?: string): Promise<string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let sha: string | undefined;
  const existRes = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${branch}`, { headers });
  if (existRes.ok) {
    const existData = await existRes.json();
    sha = existData.sha;
  }

  const encoder = new TextEncoder();
  const bytes = encoder.encode(content);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const encoded = btoa(binary);

  const body: any = { message, content: encoded, branch };
  if (sha) body.sha = sha;

  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GitHub write failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.commit?.sha?.slice(0, 7) || 'committed';
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  
  if (action === 'health') {
    return Response.json({ status: 'ok' });
  }
  
  return Response.json({ error: 'Use POST for agent execution' }, { status: 405 });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    mode = 'build',
    provider = 'openrouter',
    model = 'anthropic/claude-3.5-sonnet',
    apiKey,
    repo,
    branch = 'main',
    githubToken,
    prompt,
    context,
  } = body;

  const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;
  if (!effectiveApiKey) {
    return Response.json({ error: 'AI API Key missing' }, { status: 401 });
  }

  const normalizedModel = normalizeModel(provider, model);
  const repoTree = repo ? await getRepoTree(repo, branch, githubToken) : '';

  const systemPrompt = `You are GoCodar AI ${mode.toUpperCase()} MODE.
Repository: ${repo || 'none'} (branch: ${branch})
${repoTree ? `File tree:\n${repoTree}\n` : ''}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `${context || ''}\n\n[Mode: ${mode.toUpperCase()}]\n${prompt}` },
  ];

  try {
    const modelRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${effectiveApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://gocodar.dev',
        'X-Title': 'GoCodar Agent',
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
      const err = await modelRes.text();
      return Response.json({ error: `AI API error: ${err}` }, { status: 502 });
    }

    const modelData = await modelRes.json();
    const choice = modelData.choices?.[0];

    if (!choice) {
      return Response.json({ error: 'No response from AI' }, { status: 500 });
    }

    const content = choice.message?.content || '';
    const toolCalls = choice.message?.tool_calls || [];
    const filesWritten: string[] = [];

    for (const tc of toolCalls) {
      if (tc.function?.name === 'read_file' || tc.function?.name === 'list_files' || tc.function?.name === 'search_code') {
        continue;
      }

      if (tc.function?.name === 'write_file' || tc.function?.name === 'create_file') {
        try {
          const args = JSON.parse(tc.function.arguments);
          if (args.path && args.content && repo && githubToken) {
            const sha = await writeFile(repo, args.path, args.content, args.commit_message || `agent: update ${args.path}`, branch, githubToken);
            filesWritten.push(args.path);
          }
        } catch (e) {
          console.error('Tool execution error:', e);
        }
      }
    }

    const commitHash = filesWritten.length > 0 ? filesWritten.join(', ') : null;

    return Response.json({
      success: true,
      mode,
      content,
      filesWritten,
      commitHash,
      toolCalls: toolCalls.length,
    });

  } catch (err: any) {
    return Response.json({ error: err.message || 'Agent execution failed' }, { status: 500 });
  }
}