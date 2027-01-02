import { ANTHROPIC_MODELS } from '../models';
import { AIProviderAdapter, AIRequest, AIResponse, AIStreamEvent, ModelMetaData } from '../types';
import { anthropicParams, fetchModel } from '../request-params';
import { sanitizeModel } from '../defaults';

export class AnthropicAdapter implements AIProviderAdapter {
  async validateCredential(apiKey: string): Promise<boolean> {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-5-5',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'ping' }],
        }),
      });
      return res.status !== 401 && res.status !== 403;
    } catch {
      return false;
    }
  }

  async listModels(apiKey?: string): Promise<ModelMetaData[]> {
    // BYOK only: never list with a platform key.
    const keyToUse = apiKey;
    if (keyToUse) {
      try {
        const res = await fetch('https://api.anthropic.com/v1/models', {
          headers: {
            'x-api-key': keyToUse,
            'anthropic-version': '2023-06-01',
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data) && data.data.length > 0) {
            return data.data.map((m: any) => ({
              id: m.id,
              name: m.display_name || m.id,
              provider: 'anthropic',
              contextWindow: 200000,
              supportsVision: true,
              supportsTools: true,
            }));
          }
        }
      } catch {
        // Fallback below
      }
    }

    // Static fallback (current models only). Never used when a key was rejected; see the models route.
    // Built-in list (shared with the UI). Used only when the live provider list is unavailable.
    return ANTHROPIC_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      provider: 'anthropic',
      contextWindow: 1000000,
      supportsTools: true,
      supportsVision: true,
      supportsReasoning: false,
    }));
  }

  async chat(apiKey: string, request: AIRequest): Promise<AIResponse> {
    const systemMsg = request.messages.find(m => m.role === 'system')?.content;
    const userMsgs = request.messages.filter(m => m.role !== 'system');

    const model = sanitizeModel('anthropic', request.model);
    const res = await fetchModel('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        system: systemMsg,
        messages: userMsgs,
        ...anthropicParams(model, { temperature: request.temperature, maxTokens: request.maxTokens }),
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return {
      id: data.id,
      model: data.model,
      content: data.content[0]?.text || '',
      usage: data.usage ? {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
      } : undefined,
    };
  }

  async *stream(apiKey: string, request: AIRequest): AsyncIterable<AIStreamEvent> {
    const systemMsg = request.messages.find(m => m.role === 'system')?.content;
    const userMsgs = request.messages.filter(m => m.role !== 'system');

    const model = sanitizeModel('anthropic', request.model);
    const res = await fetchModel('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        system: systemMsg,
        messages: userMsgs,
        ...anthropicParams(model, { temperature: request.temperature, maxTokens: request.maxTokens }),
        stream: true,
      }),
    });

    if (!res.ok || !res.body) {
      yield { type: 'error', error: `Anthropic stream failed (${res.status})` };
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
        if (line.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
              yield { type: 'chunk', content: parsed.delta.text };
            }
          } catch {
            // ignore
          }
        }
      }
    }
    yield { type: 'done' };
  }
}
