export const DEFAULT_FALLBACK_MODEL = 'anthropic/claude-sonnet-5.6';

export const OPENAI_COMPATIBLE_ENDPOINTS: Record<string, string> = {
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
};

export function isOpenAICompatible(provider: string): boolean {
  return provider === 'openrouter' || provider === 'openai' || provider === 'gemini';
}

/** Current default model for each provider. Used when nothing valid is saved. */
export const PROVIDER_DEFAULT_MODEL: Record<string, string> = {
  openrouter: DEFAULT_FALLBACK_MODEL,
  openai: 'gpt-6.2-sol',
  anthropic: 'claude-sonnet-5-6',
  gemini: 'gemini-4-carbon',
};

// Model defaults are constants: there is no platform AI key, so no platform model env var is needed.
// Users always pick their own model from their provider's list.
export const DEFAULT_CLIENT_OPENROUTER_MODEL = DEFAULT_FALLBACK_MODEL;

export const DEFAULT_SERVER_OPENROUTER_MODEL = DEFAULT_FALLBACK_MODEL;

/**
 * Exact model IDs that no longer work (retired or shut down), per provider docs, Dec 2026.
 * Kept for clarity. The pattern rules below catch whole generations that are not listed here.
 */
export const RETIRED_MODEL_SLUGS: string[] = [
  // OpenRouter
  'openai/gpt-3.5-turbo', 'openai/gpt-4', 'openai/gpt-4-turbo', 'openai/gpt-4o', 'openai/gpt-4o-mini', 'openai/gpt-4.1',
  'openai/o1', 'openai/o1-preview', 'openai/o1-mini', 'openai/o3', 'openai/o3-mini', 'openai/o4-mini',
  'openai/gpt-5', 'openai/gpt-5-mini', 'openai/gpt-5-nano',
  'anthropic/claude-3.5-sonnet', 'anthropic/claude-3-opus', 'anthropic/claude-3-haiku', 'anthropic/claude-opus-4.1',
  'anthropic/claude-sonnet-4', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-haiku-4.5',
  'google/gemini-2.0-flash', 'google/gemini-2.5-flash', 'google/gemini-2.5-pro', 'google/gemini-4-argon',
  'meta-llama/llama-3.1-70b-instruct', 'meta-llama/llama-3.3-70b-instruct:free',
  // Direct providers (bare IDs)
  'gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo', 'o1', 'o1-preview', 'o1-mini', 'o3', 'o3-mini', 'o4-mini',
  'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229', 'claude-3-haiku-20240307',
  'claude-3-7-sonnet-latest', 'claude-sonnet-4-5', 'claude-opus-4-1', 'claude-haiku-4-5-20251001',
  'gemini-2.0-flash', 'gemini-2.0-flash-exp', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-pro-latest',
  'gemini-1.5-flash-latest', 'gemini-1.5-flash-8b', 'gemini-4-argon',
];

/**
 * Whole generations that are retired, matched on the bare model name (vendor prefix removed).
 * Anything matching these is replaced, even if it is not in the exact list above.
 */
const RETIRED_PATTERNS: Record<string, RegExp[]> = {
  anthropic: [/^claude-(instant|2|3)([.-]|$)/, /^claude-3[.-]/, /^claude-(sonnet|opus|haiku)-4([.-]|$)/],
  openai: [/^(gpt-3|gpt-4|gpt-5|o1|o3|o4)/, /^chatgpt-4o/],
  gemini: [/^gemini-(1|2)\./, /^gemini-4-argon/],
  openrouter: [/^(gpt-3|gpt-4|gpt-5|o1|o3|o4)/, /^claude-(instant|2|3)/, /^gemini-(1|2)\./],
};

function bareName(model: string): string {
  const m = model.trim().toLowerCase();
  return m.includes('/') ? m.slice(m.lastIndexOf('/') + 1) : m;
}

export function isRetiredModelSlug(slug: string, provider?: string): boolean {
  const m = slug.trim().toLowerCase();
  if (RETIRED_MODEL_SLUGS.includes(m)) return true;
  const rules = RETIRED_PATTERNS[provider ?? ''] ?? [
    ...RETIRED_PATTERNS.anthropic,
    ...RETIRED_PATTERNS.openai,
    ...RETIRED_PATTERNS.gemini,
  ];
  const name = bareName(m);
  return rules.some((re) => re.test(name));
}

/**
 * Return a model that is safe to use for this provider. A saved, requested, or stale model that is
 * retired (or empty) is replaced with the provider's current default. Use this everywhere a model
 * comes from storage or an older session, so an old ID can never reach the provider.
 */
export function sanitizeModel(provider: string, model?: string | null): string {
  const fallback = PROVIDER_DEFAULT_MODEL[provider] ?? DEFAULT_FALLBACK_MODEL;
  const m = (model || '').trim();
  if (!m) return fallback;
  if (isRetiredModelSlug(m, provider)) return fallback;
  return m;
}

export function resolveModel(provider: string, model?: string): string {
  const m = (model || '').trim();

  if (provider === 'openrouter') {
    if (!m || isRetiredModelSlug(m, provider)) return DEFAULT_SERVER_OPENROUTER_MODEL;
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
    return sanitizeModel('openai', m.replace(/^openai\//, ''));
  }
  if (provider === 'anthropic') {
    return sanitizeModel('anthropic', m.replace(/^anthropic\//, ''));
  }
  if (provider === 'gemini') {
    return sanitizeModel('gemini', m.replace(/^google\//, ''));
  }
  return m;
}
