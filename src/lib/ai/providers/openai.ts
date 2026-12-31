import { AIProviderAdapter, AIRequest, AIResponse, AIStreamEvent, ModelMetaData } from '../types';

export class OpenAIAdapter implements AIProviderAdapter {
  async validateCredential(apiKey: string): Promise<boolean> {
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      return res.status === 200;
    } catch {
      return false;
    }
  }

  async listModels(apiKey?: string): Promise<ModelMetaData[]> {
    // BYOK only: never list with a platform key.
    const keyToUse = apiKey;
    if (keyToUse) {
      try {
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${keyToUse}` },
        });
        if (res.ok) {
          const data = await res.json();
          const items = (data.data || []).filter((m: any) => {
            const id = (m.id || '').toLowerCase();
            return (
              (id.startsWith('gpt-') || id.startsWith('o1') || id.startsWith('o3') || id.startsWith('chatgpt-')) &&
              !id.includes('realtime') &&
              !id.includes('audio') &&
              !id.includes('transcription') &&
              !id.includes('embedding')
            );
          });

          // Sort prioritizing primary models first
          items.sort((a: any, b: any) => {
            const prio = (id: string) => {
              if (id === 'gpt-4o') return 1;
              if (id === 'gpt-4o-mini') return 2;
              if (id.startsWith('o1')) return 3;
              if (id.startsWith('o3')) return 4;
              if (id.includes('turbo')) return 5;
              return 10;
            };
            return prio(a.id) - prio(b.id);
          });

          if (items.length > 0) {
            return items.map((m: any) => ({
              id: m.id,
              name: m.id,
              provider: 'openai',
              supportsTools: true,
              supportsVision: m.id.includes('4o') || m.id.includes('vision'),
              supportsReasoning: m.id.startsWith('o1') || m.id.startsWith('o3'),
            }));
          }
        }
      } catch {
        // Fallback below
      }
    }

    return [
      { id: 'gpt-4o', name: 'GPT-4o (Omni Flagship)', provider: 'openai', contextWindow: 128000, supportsTools: true, supportsVision: true },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Fast & Cheap)', provider: 'openai', contextWindow: 128000, supportsTools: true, supportsVision: true },
      { id: 'o1-preview', name: 'o1 Preview (Reasoning)', provider: 'openai', contextWindow: 128000, supportsTools: true, supportsReasoning: true },
      { id: 'o1-mini', name: 'o1 Mini (Fast Reasoning)', provider: 'openai', contextWindow: 128000, supportsTools: true, supportsReasoning: true },
      { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'openai', contextWindow: 128000, supportsTools: true },
      { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', provider: 'openai', contextWindow: 16385, supportsTools: true },
    ];
  }

  async chat(apiKey: string, request: AIRequest): Promise<AIResponse> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return {
      id: data.id,
      model: data.model,
      content: data.choices[0]?.message?.content || '',
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      } : undefined,
    };
  }

  async *stream(apiKey: string, request: AIRequest): AsyncIterable<AIStreamEvent> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: request.model,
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
            // ignore malformed chunk
          }
        }
      }
    }
    yield { type: 'done' };
  }
}
