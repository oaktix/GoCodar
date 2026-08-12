import { NextRequest } from 'next/server';
import { AIOrchestrator } from '@/lib/orchestrator/orchestrator';
import { readFile } from '@/lib/tools/files';
import { gitStatus, getDiff } from '@/lib/tools/git';

export const runtime = 'nodejs';
export const maxDuration = 300;

const orchestrators = new Map<string, AIOrchestrator>();

function getOrCreateOrch(sessionId: string): AIOrchestrator {
  let orch = orchestrators.get(sessionId);
  if (!orch) {
    orch = new AIOrchestrator({
      autoSwitchToBuild: true,
      requireApprovalForBuild: false,
      maxConcurrentTasks: 3,
      verificationSteps: ['build', 'typecheck'],
    });
    orchestrators.set(sessionId, orch);
  }
  return orch;
}

async function executeChatCompletion(
  messages: Array<{ role: string; content: string }>,
  provider: string,
  model: string,
  apiKey: string,
  tools: any[]
): Promise<any> {
  const normalizedModel = model || 'anthropic/claude-3.5-sonnet';
  
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://gocodar.dev',
      'X-Title': 'GoCodar Orchestrator',
    },
    body: JSON.stringify({
      model: normalizedModel,
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.1,
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`AI API error: ${res.status} - ${errText}`);
  }

  return res.json();
}

async function thinkStep(context: string, mode: 'plan' | 'build', apiKey: string): Promise<string> {
  const prompt = mode === 'plan'
    ? `You are in PLAN MODE. Analyze the following request and create a detailed implementation plan. Break down the work into specific files to modify and line-by-line changes needed. DO NOT write the code yet, just plan it. Format as numbered steps with file paths and modification descriptions.\n\nREQUEST: ${context}`
    : `You are in BUILD MODE. Execute the following implementation plan. Read the files first, then make the necessary changes, write the updated code to files, and commit to GitHub.\n\nPLAN: ${context}`;

  const response = await executeChatCompletion(
    [{ role: 'system', content: 'You are GoCodar AI Orchestrator. Be precise and efficient.' }, { role: 'user', content: prompt }],
    'openrouter',
    'anthropic/claude-3.5-sonnet',
    apiKey,
    []
  );

  return response.choices?.[0]?.message?.content || '';
}

async function executeStepWithTools(
  context: string,
  mode: 'plan' | 'build',
  provider: string,
  model: string,
  apiKey: string,
  repo: string,
  branch: string,
  token: string
): Promise<{ success: boolean; output: string; filesChanged: string[] }> {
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
        description: 'Write or update a file in the repository.',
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
  ];

  const repoTree = repo ? await getRepositoryTree(repo, branch, token) : '';
  
  const systemPrompt = mode === 'plan'
    ? `You are GoCodar AI in PLAN MODE for ${repo}. Repository tree:\n${repoTree}\n\nAnalyze and create a detailed plan. DO NOT modify files yet.`
    : `You are GoCodar AI in BUILD MODE for ${repo}. Repository tree:\n${repoTree}\n\nExecute the implementation. Use write_file to create/modify files and commit directly.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `${mode === 'plan' ? '[Mode: PLAN]' : '[Mode: BUILD]'}\n\n${context}` },
  ];

  const response = await executeChatCompletion(messages, provider, model, apiKey, AGENT_TOOLS);
  const choice = response.choices?.[0];

  if (!choice) {
    return { success: false, output: 'No response from AI', filesChanged: [] };
  }

  const content = choice.message?.content || '';
  const filesChanged: string[] = [];

  if (mode === 'build') {
    const written = await parseAndApplyCodeBlocks(content, repo, branch, token);
    filesChanged.push(...written);
  }

  return { success: true, output: content, filesChanged };
}

async function getRepositoryTree(repo: string, branch: string, token?: string): Promise<string> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers });
  if (!res.ok) return '';

  const data = await res.json();
  if (data.tree && Array.isArray(data.tree)) {
    return data.tree.filter((f: any) => f.type === 'blob').map((f: any) => f.path).join('\n');
  }
  return '';
}

async function parseAndApplyCodeBlocks(text: string, repo: string, branch: string, token?: string): Promise<string[]> {
  if (!repo || !token) return [];
  
  const committedPaths: string[] = [];
  const fileBlockRegex = /```[\w]*\n\s*(?:\/\/|\/\*|#|<!--)\s*([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)\s*(?:\*\/|-->)?\n([\s\S]*?)```/g;
  let match;

  while ((match = fileBlockRegex.exec(text)) !== null) {
    const filePath = match[1].trim();
    const fileContent = match[2];
    if (filePath && fileContent) {
      try {
        await writeFileToRepo(repo, filePath, fileContent, `orchestrator: update ${filePath}`, branch, token);
        committedPaths.push(filePath);
      } catch (err) {
        console.error(`Failed to write ${filePath}:`, err);
      }
    }
  }

  return committedPaths;
}

async function writeFileToRepo(
  repo: string,
  path: string,
  content: string,
  message: string,
  branch: string,
  token?: string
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

  if (!res.ok) throw new Error(`GitHub write failed: ${res.status}`);
  const data = await res.json();
  return data.commit?.sha || 'committed';
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    action,
    sessionId,
    userRequest,
    provider = 'openrouter',
    model = 'anthropic/claude-3.5-sonnet',
    apiKey,
    repo,
    branch = 'main',
    githubToken,
    autoSwitch = true,
  } = body;

  const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;
  if (!effectiveApiKey) {
    return Response.json({ error: 'AI API Key missing' }, { status: 401 });
  }

  const orch = getOrCreateOrch(sessionId || 'default');
  const startTime = Date.now();

  try {
    if (action === 'orchestrate') {
      orch.setState({ ...orch.getState(), isProcessing: true });

      const objective = await orch.createObjective(userRequest, { repo, branch });

      // Step 1: Run in PLAN mode
      const planResult = await thinkStep(userRequest, 'plan', effectiveApiKey);
      objective.planModeOutput = planResult;
      objective.updatedAt = Date.now();

      this.emit({ type: 'task_completed', payload: { id: `plan_${Date.now()}`, objectiveId: objective.id, status: 'completed' }, timestamp: Date.now() });

      // Step 2: Analyze plan and decide if we should switch to build
      const shouldBuild = autoSwitch || planResult.length > 0;

      if (!shouldBuild) {
        orch.setState({ ...orch.getState(), isProcessing: false });
        return Response.json({
          success: true,
          mode: 'plan',
          objective,
          recommendation: 'Review plan before proceeding to build',
        });
      }

      // Step 3: Run in BUILD mode
      const buildResult = await executeStepWithTools(
        planResult,
        'build',
        provider,
        model,
        effectiveApiKey,
        repo,
        branch,
        githubToken
      );

      objective.buildModeOutput = buildResult.output;
      objective.updatedAt = Date.now();

      // Step 4: Verify results
      const filesChanged = buildResult.filesChanged.length;
      const status = buildResult.success ? 'completed' : 'failed';

      orch.setState({ ...orch.getState(), isProcessing: false });

      return Response.json({
        success: true,
        mode: 'build',
        objective,
        filesChanged,
        buildSuccess: buildResult.success,
        elapsed: Date.now() - startTime,
      });
    }

    if (action === 'get_state') {
      return Response.json({ state: orch.getState() });
    }

    if (action === 'create_objective') {
      const obj = await orch.createObjective(userRequest, { repo, branch });
      return Response.json({ success: true, objective: obj });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err: any) {
    orch.setState({ ...orch.getState(), isProcessing: false });
    return Response.json({ error: err.message }, { status: 500 });
  }
}