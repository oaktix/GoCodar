export const DEFAULT_FALLBACK_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';

export const OPENAI_COMPATIBLE_ENDPOINTS: Record<string, string> = {
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
};

export function isOpenAICompatible(provider: string): boolean {
  return provider === 'openrouter' || provider === 'openai' || provider === 'gemini';
}

export const DEFAULT_CLIENT_OPENROUTER_MODEL =
  process.env.NEXT_PUBLIC_OPENROUTER_MODEL || DEFAULT_FALLBACK_MODEL;

export const DEFAULT_SERVER_OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL || process.env.NEXT_PUBLIC_OPENROUTER_MODEL || DEFAULT_FALLBACK_MODEL;

export const RETIRED_MODEL_SLUGS = [
  'anthropic/claude-3.5-sonnet',
  'claude-3.5-sonnet',
  'claude-3-5-sonnet',
  'anthropic/claude-3.5-haiku',
  'anthropic/claude-3-opus',
  'anthropic/claude-3-sonnet',
  'anthropic/claude-3-haiku',
  'anthropic/claude-3.7-sonnet',
  'google/gemini-pro-1.5',
  'google/gemini-flash-1.5',
  'google/gemini-2.0-flash-exp',
  'google/gemini-flash-1.5-exp:free',
  'deepseek/deepseek-r1:free',
  'deepseek/deepseek-chat:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'meta-llama/llama-3.1-405b-instruct:free',
  'meta-llama/llama-3.1-405b-instruct:free',
  'meta-llama/llama-3.1-70b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'mistralai/mistral-7b-instruct:free',
  'nvidia/llama-3.1-nemotron-70b-instruct:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'google/gemini-2.0-flash-exp',
  'mistralai/codestral-2501',
  'mistralai/mistral-large-2411',
  'openai/o1-preview',
  'openai/o1-mini',
];

export function isRetiredModelSlug(slug: string): boolean {
  return RETIRED_MODEL_SLUGS.includes(slug.trim().toLowerCase());
}

export function resolveModel(provider: string, model?: string): string {
  const envServer =
    process.env.OPENROUTER_MODEL || process.env.NEXT_PUBLIC_OPENROUTER_MODEL || DEFAULT_SERVER_OPENROUTER_MODEL;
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
      return 'claude-3-5-sonnet-20241022';
    }
    return cleaned;
  }
  if (provider === 'gemini') {
    const cleaned = m.replace(/^google\//, '');
    if (!m || isRetiredModelSlug(m)) return 'gemini-1.5-pro-latest';
    return cleaned;
  }
  return m;
}