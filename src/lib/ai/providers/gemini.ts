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

  async listModels(apiKey: string): Promise<ModelMetaData[]> {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
      const data = await res.json();
      return (data.models || []).map((m: any) => ({
        id: m.name.replace('models/', ''),
        name: m.displayName || m.name,
        provider: 'gemini',
        contextWindow: m.inputTokenLimit,
      }));
    } catch {
      return [];
    }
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
