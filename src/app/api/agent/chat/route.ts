import { NextRequest, NextResponse } from 'next/server';
import { getAIProviderAdapter } from '@/lib/ai/factory';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, provider = 'openrouter', model, apiKey } = body;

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

    // System prompt to ensure clean, precise, non-slop technical responses
    const systemPrompt = {
      role: 'system',
      content: `You are GoCodar AI, an expert agentic software engineer pair-programming with the user.
Guidelines:
1. Provide concise, clean, highly accurate technical responses.
2. Avoid unnecessary conversational filler, intros, or generic summaries ("Sure! Here is...", "As an AI language model...").
3. Do NOT use em dashes (—) or exclamation marks. Maintain a calm, neutral, technical tone.
4. Output exact code snippets in markdown code blocks with proper syntax highlighting.
5. Structure responses into clear, direct, actionable steps without fluff.`,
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
