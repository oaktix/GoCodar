import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 300;

interface Objective {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  createdAt: number;
  updatedAt: number;
  planOutput?: string;
  buildOutput?: string;
}

interface Task {
  id: string;
  objectiveId: string;
  title: string;
  description: string;
  type: 'plan' | 'build';
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'failed';
  createdAt: number;
  completedAt?: number;
}

interface OrchestratorState {
  objectives: Objective[];
  currentObjectiveId: string | null;
  mode: 'plan' | 'build';
  isProcessing: boolean;
  session: {
    repo?: string;
    branch: string;
    provider: string;
    model: string;
    apiKey?: string;
    token?: string;
    userRequest?: string;
  };
}

const states = new Map<string, OrchestratorState>();

function getState(sessionId: string): OrchestratorState {
  if (!states.has(sessionId)) {
    states.set(sessionId, {
      objectives: [],
      currentObjectiveId: null,
      mode: 'plan',
      isProcessing: false,
      session: { branch: 'main', provider: 'openrouter', model: 'anthropic/claude-3.5-sonnet' },
    });
  }
  return states.get(sessionId)!;
}

function updateState(sessionId: string, update: Partial<OrchestratorState>) {
  const state = getState(sessionId);
  Object.assign(state, update);
}

function normalizeModel(provider: string, model: string | undefined): string {
  const m = model || 'anthropic/claude-3.5-sonnet';
  if (provider === 'openrouter') {
    if (!m || m === 'claude-3.5-sonnet') return 'anthropic/claude-3.5-sonnet';
    if (!m.includes('/')) {
      if (m.startsWith('gpt')) return `openai/${m}`;
      if (m.startsWith('claude')) return `anthropic/${m}`;
      if (m.startsWith('gemini')) return `google/${m}`;
    }
    return m;
  }
  if (provider === 'anthropic') return m.replace(/^anthropic\//, '') || 'claude-3-5-sonnet-20241022';
  if (provider === 'openai') return m.replace(/^openai\//, '') || 'gpt-4o';
  return m;
}

async function getRepositoryTree(repo: string, branch: string, token?: string): Promise<string> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers });
  if (!res.ok) return '';
  
  const data = await res.json();
  if (data.tree && Array.isArray(data.tree)) {
    return data.tree.filter((f: any) => f.type === 'blob').map((f: any) => f.path).slice(0, 150).join('\n');
  }
  return '';
}

async function chatWithAI(
  messages: Array<{ role: string; content: string }>,
  apiKey: string,
  tools: any[] = [],
  model: string = 'anthropic/claude-3.5-sonnet'
): Promise<any> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://gocodar.dev',
      'X-Title': 'GoCodar Orchestrator',
    },
    body: JSON.stringify({
      model: normalizeModel('openrouter', model),
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.1,
      max_tokens: 4096,
    }),
  });
  
  if (!res.ok) throw new Error(`AI API error: ${res.status}`);
  return res.json();
}

async function writeFileToRepo(
  repo: string, path: string, content: string, message: string, branch: string, token: string
): Promise<string> {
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
    throw new Error(`GitHub write failed: ${res.status} - ${err}`);
  }

  const data = await res.json();
  return data.commit?.sha?.slice(0, 7) || 'committed';
}

async function executeBuildPlan(
  plan: string, repo: string, branch: string, token: string, apiKey: string
): Promise<{ success: boolean; output: string; filesChanged: string[] }> {
  const repoTree = await getRepositoryTree(repo, branch, token);
  
  const response = await chatWithAI(
    [
      { role: 'system', content: `You are GoCodar AI BUILD MODE. Repository: ${repo}. Write code and commit to GitHub.\n\n${repoTree ? `Files:\n${repoTree}` : ''}` },
      { role: 'user', content: plan },
    ],
    apiKey,
    [{
      type: 'function',
      function: {
        name: 'write_file',
        description: 'Write a file to repo',
        parameters: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            content: { type: 'string' },
            commit_message: { type: 'string' },
          },
          required: ['path', 'content', 'commit_message'],
        },
      },
    }],
    'claude-3.5-sonnet'
  );

  const choice = response.choices?.[0];
  if (!choice) return { success: false, output: 'No response from AI', filesChanged: [] };

  const content = choice.message?.content || '';
  const filesChanged: string[] = [];

  if (choice.message?.tool_calls) {
    for (const tc of choice.message.tool_calls) {
      if (tc.function?.name === 'write_file') {
        try {
          const args = JSON.parse(tc.function.arguments);
          if (args.path && args.content) {
            await writeFileToRepo(repo, args.path, args.content, args.commit_message || `orchestrator: update ${args.path}`, branch, token);
            filesChanged.push(args.path);
          }
        } catch (e) {}
      }
    }
  }

  return { success: true, output: content, filesChanged };
}

function generatePlan(userRequest: string): Promise<string> {
  return chatWithAI(
    [
      { role: 'system', content: 'You are GoCodar AI in PLAN MODE. Analyze the request and create a detailed plan. Format as numbered steps with file paths.' },
      { role: 'user', content: userRequest },
    ],
    'openrouter',
    [],
    'claude-3.5-sonnet'
  ).then(r => r.choices?.[0]?.message?.content || '');
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { action, sessionId, ...params } = body;

  const sessionState = getState(sessionId || 'default');
  const apiKey = params.apiKey || process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;

  if (!apiKey) {
    return Response.json({ error: 'AI API key missing' }, { status: 401 });
  }

  try {
    switch (action) {
      case 'orchestrate': {
        const { userRequest, repo, branch, token, autoSwitch = true } = params;
        
        updateState(sessionId, { ...sessionState, isProcessing: true });
        
        const id = `obj_${Date.now()}`;
        const objective: Objective = {
          id, title: 'Task', description: userRequest, status: 'pending',
          createdAt: Date.now(), updatedAt: Date.now(),
        };
        
        sessionState.objectives.push(objective);
        updateState(sessionId, { ...sessionState, currentObjectiveId: id, isProcessing: false });

        const plan = await generatePlan(userRequest);
        objective.planOutput = plan;
        objective.status = 'completed';
        objective.updatedAt = Date.now();

        updateState(sessionId, { ...sessionState, mode: 'plan' });

        if (!autoSwitch) {
          return Response.json({ success: true, mode: 'plan', objective, plan });
        }

        updateState(sessionId, { ...sessionState, mode: 'build', isProcessing: true });
        
        const build = await executeBuildPlan(plan, repo, branch, token, apiKey);
        objective.buildOutput = build.output;
        objective.status = build.success ? 'completed' : 'failed';
        objective.updatedAt = Date.now();

        updateState(sessionId, { ...sessionState, isProcessing: false });

        return Response.json({
          success: true,
          mode: 'build',
          objective,
          plan,
          buildOutput: build.output,
          filesChanged: build.filesChanged,
        });
      }

      case 'get_state':
        return Response.json({ success: true, state: sessionState });

      case 'switch_mode':
        const newMode = params.mode as 'plan' | 'build';
        updateState(sessionId, { ...sessionState, mode: newMode });
        return Response.json({ success: true, mode: newMode });

      default:
        return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: any) {
    updateState(sessionId, { ...sessionState, isProcessing: false });
    return Response.json({ error: err.message }, { status: 500 });
  }
}