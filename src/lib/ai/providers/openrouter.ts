import { AIProviderAdapter, AIRequest, AIResponse, AIStreamEvent, ModelMetaData } from '../types';
import { DEFAULT_SERVER_OPENROUTER_MODEL } from '../defaults';

export class OpenRouterAdapter implements AIProviderAdapter {
  async validateCredential(apiKey: string): Promise<boolean> {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      return res.status === 200;
    } catch {
      return false;
    }
  }

  async listModels(apiKey: string): Promise<ModelMetaData[]> {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const data = await res.json();
      return (data.data || []).map((m: any) => ({
        id: m.id,
        name: m.name || m.id,
        provider: 'openrouter',
        contextWindow: m.context_length,
        supportsVision: m.architecture?.modality?.includes('image'),
      }));
    } catch {
      return [];
    }
  }

  async chat(apiKey: string, request: AIRequest): Promise<AIResponse> {
    const primaryModel = request.model || DEFAULT_SERVER_OPENROUTER_MODEL;

    // Model fallback sequence if primary model has no active endpoints
    const modelsToTry = [
      primaryModel,
      ...(primaryModel.includes(':free')
        ? [
            'nvidia/nemotron-3-ultra-550b-a55b:free',
            'openai/gpt-oss-20b:free',
            'google/gemma-4-26b-a4b-it:free',
          ]
        : []),
      'anthropic/claude-sonnet-4.6',
      'openai/gpt-4o-mini',
      'meta-llama/llama-3.3-70b-instruct',
    ];

    const uniqueModels = Array.from(new Set(modelsToTry));
    let lastError = '';

    for (const targetModel of uniqueModels) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://gocodar.dev',
            'X-Title': 'GoCodar IDE',
          },
          body: JSON.stringify({
            model: targetModel,
            messages: request.messages,
            temperature: request.temperature ?? 0.7,
            max_tokens: request.maxTokens,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          return {
            id: data.id,
            model: data.model || targetModel,
            content: data.choices[0]?.message?.content || '',
            usage: data.usage
              ? {
                  promptTokens: data.usage.prompt_tokens,
                  completionTokens: data.usage.completion_tokens,
                  totalTokens: data.usage.total_tokens,
                }
              : undefined,
          };
        }

        const errText = await res.text();
        lastError = `OpenRouter API error (${res.status}): ${errText}`;
        // Auth failures (401/403) should abort immediately
        if (res.status === 401 || res.status === 403) {
          throw new Error(lastError);
        }
      } catch (e: any) {
        if (e.message.includes('401') || e.message.includes('403')) {
          throw e;
        }
        lastError = e.message;
      }
    }

    throw new Error(lastError || 'No active model endpoints responded from OpenRouter.');
  }

  async *stream(apiKey: string, request: AIRequest): AsyncIterable<AIStreamEvent> {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://gocodar.dev',
        'X-Title': 'GoCodar IDE',
      },
      body: JSON.stringify({
        model: request.model || DEFAULT_SERVER_OPENROUTER_MODEL,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        stream: true,
      }),
    });

    if (!res.ok || !res.body) {
      yield { type: 'error', error: `Stream failed with status ${res.status}` };
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('data: ')) {
          const dataStr = trimmed.slice(6);
          if (dataStr === '[DONE]') {
            yield { type: 'done' };
            return;
          }
          try {
            const parsed = JSON.parse(dataStr);
            const content = parsed.choices[0]?.delta?.content;
            if (content) {
              yield { type: 'chunk', content };
            }
          } catch {
            // ignore malformed JSON chunk
          }
        }
      }
    }
    yield { type: 'done' };
  }
}
