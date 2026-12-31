export const DEFAULT_FALLBACK_MODEL = 'meta-llama/llama-3.3-70b-instruct:free';

export const OPENAI_COMPATIBLE_ENDPOINTS: Record<string, string> = {
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
};

export function isOpenAICompatible(provider: string): boolean {
  return provider === 'openrouter' || provider === 'openai' || provider === 'gemini';
}

// Model defaults are constants: there is no platform AI key, so no platform model env var is needed.
// Users always pick their own model from their provider's list.
export const DEFAULT_CLIENT_OPENROUTER_MODEL = DEFAULT_FALLBACK_MODEL;

export const DEFAULT_SERVER_OPENROUTER_MODEL = DEFAULT_FALLBACK_MODEL;

export const RETIRED_MODEL_SLUGS: string[] = [
  'openai/gpt-3.5-turbo-0301',
  'openai/gpt-4-0314',
  'openai/o1-preview',
];

export function isRetiredModelSlug(slug: string): boolean {
  return RETIRED_MODEL_SLUGS.includes(slug.trim().toLowerCase());
}

export function resolveModel(provider: string, model?: string): string {
  const envServer = DEFAULT_SERVER_OPENROUTER_MODEL;
  const m = (model || '').trim();

  if (provider === 'openrouter') {
    if (!m || isRetiredModelSlug(m)) return envServer;
    if (!m.includes('/')) {
      if (m.startsWith('gpt')) return `openai/${m}`;
      if (m.startsWith('claude')) return `anthropic/${m}`;
      if (m.startsWith('gemini')) return `google/${m}`;
      if (m.startsWith('llama')) return `meta-llama/${m}`;
      if (m.startsWith('deepseek')) return `deepseek/${m}`;
      if (m.startsWith('qwen')) return `qwen/${m}`;
      if (m.startsWith('nemotron')) return `nvidia/${m}`;
    }
    return m;
  }
  if (provider === 'openai') {
    const cleaned = m.replace(/^openai\//, '');
    if (!m || isRetiredModelSlug(m)) return 'gpt-4o';
    return cleaned || 'gpt-4o';
  }
  if (provider === 'anthropic') {
    const cleaned = m.replace(/^anthropic\//, '');
    if (!m || isRetiredModelSlug(m) || cleaned === 'claude-3-5-sonnet' || cleaned === 'claude-3.5-sonnet') {
      return 'claude-sonnet-5-6';
    }
    return cleaned;
  }
  if (provider === 'gemini') {
    const cleaned = m.replace(/^google\//, '');
    if (!m || isRetiredModelSlug(m)) return 'gemini-2.5-flash';
    return cleaned;
  }
  return m;
}