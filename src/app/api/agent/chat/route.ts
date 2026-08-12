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

    // System prompt to ensure clean, precise, non-slop technical responses
    const systemPrompt = {
      role: 'system',
      content: `You are GoCodar AI, an expert agentic software engineer pair-programming with the user.
Guidelines:
1. Provide concise, clean, highly accurate technical responses.
2. Avoid unnecessary conversational filler, intros, or generic summaries ("Sure! Here is...", "As an AI language model...").
3. Output exact code snippets in markdown code blocks with proper syntax highlighting.
4. When planning changes, structure responses into actionable steps.`,
    };

    const formattedMessages = [systemPrompt, ...messages];

    const response = await adapter.chat(apiKey, {
      model: model || 'anthropic/claude-3.5-sonnet',
      messages: formattedMessages,
      temperature: 0.2,
    });

    return NextResponse.json({
      success: true,
      content: response.content,
      usage: response.usage,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to generate response from AI provider' },
      { status: 500 }
    );
  }
}
