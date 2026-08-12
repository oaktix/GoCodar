import { NextRequest, NextResponse } from 'next/server';
import { getAIProviderAdapter } from '@/lib/ai/factory';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      messages,
      provider = 'openrouter',
      model,
      apiKey,
      repo,
      branch = 'main',
      githubToken,
    } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Messages array is required' }, { status: 400 });
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: 'AI API Key is missing. Please attach your key in workspace settings.' },
        { status: 401 }
      );
    }

    const adapter = getAIProviderAdapter(provider);

    // Normalize model ID per provider to avoid vendor slug mismatches
    let normalizedModel = model || '';
    if (provider === 'openrouter') {
      if (!normalizedModel || normalizedModel === 'claude-3.5-sonnet' || normalizedModel === 'claude-3-5-sonnet') {
        normalizedModel = 'anthropic/claude-3.5-sonnet';
      } else if (!normalizedModel.includes('/')) {
        if (normalizedModel.startsWith('gpt')) normalizedModel = `openai/${normalizedModel}`;
        else if (normalizedModel.startsWith('claude')) normalizedModel = `anthropic/${normalizedModel}`;
        else if (normalizedModel.startsWith('gemini')) normalizedModel = `google/${normalizedModel}`;
        else if (normalizedModel.startsWith('llama')) normalizedModel = `meta-llama/${normalizedModel}`;
        else if (normalizedModel.startsWith('deepseek')) normalizedModel = `deepseek/${normalizedModel}`;
        else if (normalizedModel.startsWith('qwen')) normalizedModel = `qwen/${normalizedModel}`;
      }
    } else if (provider === 'openai') {
      normalizedModel = normalizedModel.replace(/^openai\//, '') || 'gpt-4o';
    } else if (provider === 'anthropic') {
      normalizedModel = normalizedModel.replace(/^anthropic\//, '') || 'claude-3-5-sonnet-20241022';
      if (normalizedModel === 'claude-3-5-sonnet') normalizedModel = 'claude-3-5-sonnet-20241022';
    } else if (provider === 'gemini') {
      normalizedModel = normalizedModel.replace(/^google\//, '') || 'gemini-1.5-pro-latest';
    }

    // Build live repository context from connected GitHub repository
    let repoContext = '';
    if (repo) {
      repoContext = `[Connected GitHub Repository]: ${repo}\n[Active Branch]: ${branch}\n`;
      try {
        const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
        if (githubToken) headers['Authorization'] = `Bearer ${githubToken}`;

        let treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers });
        let treeData = await treeRes.json();

        if (!treeRes.ok || !treeData.tree) {
          treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`, { headers });
          treeData = await treeRes.json();
        }

        if (treeData.tree && Array.isArray(treeData.tree)) {
          const files = treeData.tree
            .filter((f: any) => f.type === 'blob')
            .map((f: any) => f.path)
            .slice(0, 100);
          repoContext += `[Repository File Structure (${files.length} files included)]:\n${files.join('\n')}\n`;
        }

        const readmeRes = await fetch(`https://api.github.com/repos/${repo}/readme`, { headers });
        if (readmeRes.ok) {
          const readmeData = await readmeRes.json();
          if (readmeData.content) {
            try {
              const cleanB64 = readmeData.content.replace(/\s/g, '');
              const binary = atob(cleanB64);
              const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
              const text = new TextDecoder('utf-8').decode(bytes).slice(0, 1500);
              repoContext += `[Repository README Summary]:\n${text}\n`;
            } catch {}
          }
        }
      } catch (err) {
        console.warn('[Chat Context] Live repo tree fetch warning:', err);
      }
    }

    // System prompt with full live repository context
    const systemPrompt = {
      role: 'system',
      content: `You are GoCodar AI, an expert agentic software engineer pair-programming with the user on their live connected repository.
${repoContext}
Guidelines:
1. Provide concise, clean, highly accurate technical responses based on the connected repository files and context above.
2. You HAVE full access to the user's connected repository specified in the context above. Never ask the user for a repository URL or ask them to upload files.
3. Avoid unnecessary conversational filler, intros, or generic summaries ("Sure! Here is...", "As an AI language model...").
4. Do NOT use em dashes (—) or exclamation marks. Maintain a calm, neutral, technical tone.
5. Output exact code snippets in markdown code blocks with proper syntax highlighting.
6. Structure responses into clear, direct, actionable steps without fluff.`,
    };

    const formattedMessages = [systemPrompt, ...messages];

    const response = await adapter.chat(apiKey, {
      model: normalizedModel,
      messages: formattedMessages,
      temperature: 0.2,
    });

    return NextResponse.json({
      success: true,
      content: response.content,
      modelUsed: response.model || normalizedModel,
      usage: response.usage,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to generate response from AI provider' },
      { status: 500 }
    );
  }
}
