import { GEMINI_MODELS } from '../models';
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

    // Built-in list (shared with the UI). Used only when the live provider list is unavailable.
    return GEMINI_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      provider: 'gemini',
      contextWindow: 1000000,
      supportsTools: true,
      supportsVision: true,
      supportsReasoning: false,
    }));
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
