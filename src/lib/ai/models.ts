export interface AiModelOption {
  id: string;
  name: string;
  category?: string;
  contextWindow?: string;
  isFree?: boolean;
  recommended?: boolean;
  /** true when the entry comes from a hard-coded fallback list, not a live provider response */
  unverified?: boolean;
}

/**
 * Static fallback lists. These are only shown when the live provider list cannot be
 * fetched. Retired model IDs were removed (checked against vendor deprecation pages,
 * Dec 2026). Entries still marked `unverified` must be confirmed against the live list.
 */
export const OPENROUTER_MODELS: AiModelOption[] = [
  // ── FREE MODELS ON OPENROUTER (availability and data policy vary; see FreeModelNotice) ──
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: '[FREE] Nvidia: Nemotron 3 Ultra 550B', category: 'free', contextWindow: '128k', isFree: true, unverified: true },
  { id: 'nvidia/nemotron-3-super-120b-a12b:free', name: '[FREE] Nvidia: Nemotron 3 Super 120B', category: 'free', contextWindow: '128k', isFree: true, unverified: true },
  { id: 'openai/gpt-oss-20b:free', name: '[FREE] OpenAI: GPT-OSS 20B', category: 'free', contextWindow: '128k', isFree: true, unverified: true },
  { id: 'google/gemma-4-26b-a4b-it:free', name: '[FREE] Google: Gemma 4 26B Instruct', category: 'free', contextWindow: '128k', isFree: true, unverified: true },

  // ── PAID / PREMIUM MODELS ON OPENROUTER ────────────────────────────────
  { id: 'anthropic/claude-sonnet-4.6', name: 'Anthropic: Claude Sonnet 4.6 (Recommended)', category: 'anthropic', contextWindow: '1M', recommended: true },
  { id: 'anthropic/claude-opus-4.5', name: 'Anthropic: Claude Opus 4.5', category: 'anthropic', contextWindow: '200k' },
  { id: 'openai/gpt-4o', name: 'OpenAI: GPT-4o (Omni)', category: 'openai', contextWindow: '128k' },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o Mini', category: 'openai', contextWindow: '128k' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek V3 (Chat)', category: 'deepseek', contextWindow: '64k' },
  { id: 'deepseek/deepseek-r1', name: 'DeepSeek: DeepSeek R1 (Reasoning)', category: 'deepseek', contextWindow: '64k' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Meta: Llama 3.3 70B Instruct', category: 'meta-llama', contextWindow: '128k' },
  { id: 'qwen/qwen-2.5-coder-32b-instruct', name: 'Qwen: Qwen 2.5 Coder 32B Instruct', category: 'qwen', contextWindow: '128k' },
];

export const OPENAI_MODELS: AiModelOption[] = [
  { id: 'gpt-4o', name: 'GPT-4o (Omni Flagship)', contextWindow: '128k', recommended: true },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Fast & Cheap, deprecated Jan 2027)', contextWindow: '128k' },
];

export const ANTHROPIC_MODELS: AiModelOption[] = [
  { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', contextWindow: '1M', recommended: true, unverified: true },
  { id: 'claude-opus-5-6', name: 'Claude Opus 5.6', contextWindow: '1M', unverified: true },
  { id: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5', contextWindow: '200k', unverified: true },
];

export const GEMINI_MODELS: AiModelOption[] = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', contextWindow: '1M', unverified: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', contextWindow: '1M', unverified: true },
];

export const PROVIDER_MODELS_MAP: Record<string, AiModelOption[]> = {
  openrouter: OPENROUTER_MODELS,
  openai: OPENAI_MODELS,
  anthropic: ANTHROPIC_MODELS,
  gemini: GEMINI_MODELS,
};
