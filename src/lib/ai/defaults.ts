export const DEFAULT_FALLBACK_MODEL = 'google/gemma-4-31b-it:free';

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

/**
 * Model IDs that no longer work (retired or shut down), per provider docs, Dec 2026.
 * A saved or requested ID in this list is replaced with the provider's current default.
 */
export const RETIRED_MODEL_SLUGS: string[] = [
  // OpenRouter
  'openai/gpt-3.5-turbo', 'openai/gpt-3.5-turbo-0301', 'openai/gpt-4', 'openai/gpt-4-0314', 'openai/gpt-4-turbo',
  'openai/gpt-4o', 'openai/gpt-4o-mini', 'openai/gpt-4.1', 'openai/o1', 'openai/o1-preview', 'openai/o1-mini',
  'openai/o3', 'openai/o3-mini', 'openai/o4-mini', 'openai/gpt-5', 'openai/gpt-5-mini', 'openai/gpt-5-nano',
  'anthropic/claude-3.5-sonnet', 'anthropic/claude-3-opus', 'anthropic/claude-3-haiku', 'anthropic/claude-opus-4.1',
  'anthropic/claude-sonnet-4', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-haiku-4.5',
  'google/gemini-2.0-flash', 'google/gemini-2.0-flash-001', 'google/gemini-2.5-flash', 'google/gemini-2.5-pro',
  'google/gemini-4-argon', 'meta-llama/llama-3.1-70b-instruct', 'meta-llama/llama-3.3-70b-instruct:free',
  // Direct providers (bare IDs)
  'gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo', 'o1', 'o1-preview', 'o1-mini', 'o3', 'o3-mini', 'o4-mini',
  'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229', 'claude-3-haiku-20240307',
  'claude-3-7-sonnet-latest', 'claude-sonnet-4-5', 'claude-opus-4-1', 'claude-haiku-4-5-20251001',
  'gemini-2.0-flash', 'gemini-2.0-flash-exp', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-pro-latest',
  'gemini-1.5-flash-latest', 'gemini-1.5-flash-8b', 'gemini-4-argon',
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
    if (!m || isRetiredModelSlug(m)) return 'gpt-6.2-sol';
    return cleaned || 'gpt-6.2-sol';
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
    if (!m || isRetiredModelSlug(m)) return 'gemini-3.8-flash';
    return cleaned;
  }
  return m;
}