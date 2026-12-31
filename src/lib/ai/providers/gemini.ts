import { AIProviderAdapter, AIRequest, AIResponse, AIStreamEvent, ModelMetaData } from '../types';

export class GeminiAdapter implements AIProviderAdapter {
  async validateCredential(apiKey: string): Promise<boolean> {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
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
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${keyToUse}`);
        if (res.ok) {
          const data = await res.json();
          const items = (data.models || []).filter((m: any) => {
            const methods: string[] = m.supportedGenerationMethods || [];
            return methods.includes('generateContent') && !m.name.includes('embedding') && !m.name.includes('aqa');
          });

          if (items.length > 0) {
            return items.map((m: any) => ({
              id: m.name.replace(/^models\//, ''),
              name: m.displayName || m.name.replace(/^models\//, ''),
              provider: 'gemini',
              contextWindow: m.inputTokenLimit,
              supportsVision: true,
              supportsTools: true,
            }));
          }
        }
      } catch {
        // Fallback below
      }
    }

    return [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', provider: 'gemini', contextWindow: 1048576, supportsVision: true, supportsTools: true },
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', provider: 'gemini', contextWindow: 1048576, supportsVision: true, supportsTools: true },
      { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash (Experimental)', provider: 'gemini', contextWindow: 1048576, supportsVision: true, supportsTools: true },
      { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro', provider: 'gemini', contextWindow: 2097152, supportsVision: true, supportsTools: true },
      { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash', provider: 'gemini', contextWindow: 1048576, supportsVision: true, supportsTools: true },
      { id: 'gemini-1.5-flash-8b', name: 'Gemini 1.5 Flash 8B', provider: 'gemini', contextWindow: 1048576, supportsVision: true, supportsTools: true },
    ];
  }

  async chat(apiKey: string, request: AIRequest): Promise<AIResponse> {
    const contents = request.messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const modelName = request.model.startsWith('models/') ? request.model : `models/${request.model}`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return {
      id: `gemini-${Date.now()}`,
      model: request.model,
      content: text,
    };
  }

  async *stream(apiKey: string, request: AIRequest): AsyncIterable<AIStreamEvent> {
    // Basic streaming implementation wrapper for Gemini
    try {
      const resp = await this.chat(apiKey, request);
      yield { type: 'chunk', content: resp.content };
      yield { type: 'done' };
    } catch (err: any) {
      yield { type: 'error', error: err.message };
    }
  }
}
