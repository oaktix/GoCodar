export interface AiModelOption {
  id: string;
  name: string;
  category?: string;
  contextWindow?: string;
  isFree?: boolean;
  recommended?: boolean;
  /** true when the entry comes from a built-in list, not a live provider response */
  unverified?: boolean;
}

/**
 * Built-in model lists, used only when a provider's live list cannot be fetched.
 * Source: each provider's own model documentation, checked against its deprecation page.
 * Last checked: December 2026. Live lists from the provider always take precedence.
 *
 * Retired and deprecated IDs are deliberately absent (see RETIRED_MODEL_IDS in defaults.ts).
 */

/** OpenRouter: current paid models from several vendors. */
export const OPENROUTER_MODELS: AiModelOption[] = [
  { id: 'anthropic/claude-sonnet-5.6', name: 'Anthropic: Claude Sonnet 5.6', category: 'anthropic', contextWindow: '1M', recommended: true, unverified: true },
  { id: 'anthropic/claude-opus-5.6', name: 'Anthropic: Claude Opus 5.6', category: 'anthropic', contextWindow: '1M', unverified: true },
  { id: 'anthropic/claude-haiku-5.5', name: 'Anthropic: Claude Haiku 5.5', category: 'anthropic', contextWindow: '1M', unverified: true },
  { id: 'openai/gpt-6.2-sol', name: 'OpenAI: GPT-6.2 Sol', category: 'openai', contextWindow: '1M', unverified: true },
  { id: 'openai/gpt-6.3-astra', name: 'OpenAI: GPT-6.3 Astra', category: 'openai', contextWindow: '1M', unverified: true },
  { id: 'openai/gpt-6-luna', name: 'OpenAI: GPT-6 Luna', category: 'openai', contextWindow: '1M', unverified: true },
  { id: 'google/gemini-3.8-flash', name: 'Google: Gemini 3.8 Flash', category: 'google', contextWindow: '1M', unverified: true },
  { id: 'deepseek/deepseek-v4-pro', name: 'DeepSeek: V4 Pro', category: 'deepseek', contextWindow: '1M', unverified: true },
  { id: 'deepseek/deepseek-v4-flash', name: 'DeepSeek: V4 Flash', category: 'deepseek', contextWindow: '1M', unverified: true },
  { id: 'x-ai/grok-4.7', name: 'xAI: Grok 4.7', category: 'x-ai', contextWindow: '500k', unverified: true },
  { id: 'qwen/qwen3.8-flash', name: 'Qwen: Qwen 3.8 Flash', category: 'qwen', contextWindow: '1M', unverified: true },
  { id: 'mistralai/mistral-medium-3-5', name: 'Mistral: Medium 3.5', category: 'mistralai', contextWindow: '262k', unverified: true },
];

/** OpenRouter free models. Availability and data policy vary; see FreeModelNotice. */
export const OPENROUTER_FREE_MODELS: AiModelOption[] = [
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: '[FREE] Nvidia: Nemotron 3 Ultra 550B', category: 'free', contextWindow: '1M', isFree: true, unverified: true },
  { id: 'nvidia/nemotron-3.5-lightning:free', name: '[FREE] Nvidia: Nemotron 3.5 Lightning', category: 'free', contextWindow: '1M', isFree: true, unverified: true },
  { id: 'z-ai/glm-5.3:free', name: '[FREE] Z.ai: GLM 5.3', category: 'free', contextWindow: '1M', isFree: true, unverified: true },
  { id: 'google/gemma-4-31b-it:free', name: '[FREE] Google: Gemma 4 31B', category: 'free', contextWindow: '262k', isFree: true, unverified: true },
  { id: 'google/gemma-4-26b-a4b-it:free', name: '[FREE] Google: Gemma 4 26B', category: 'free', contextWindow: '262k', isFree: true, unverified: true },
];

/** OpenAI direct. Current flagship first. */
export const OPENAI_MODELS: AiModelOption[] = [
  { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol (balanced)', contextWindow: '1M', recommended: true, unverified: true },
  { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra (flagship, hardest tasks)', contextWindow: '1M', unverified: true },
  { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra (fast, efficient)', contextWindow: '1M', unverified: true },
  { id: 'gpt-6-luna', name: 'GPT-6 Luna (lowest cost, high volume)', contextWindow: '1M', unverified: true },
];

/** Anthropic direct. Current lineup. */
export const ANTHROPIC_MODELS: AiModelOption[] = [
  { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', contextWindow: '1M', recommended: true, unverified: true },
  { id: 'claude-opus-5-6', name: 'Claude Opus 5.6 (long agentic work)', contextWindow: '1M', unverified: true },
  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2 (demanding reasoning)', contextWindow: '1M', unverified: true },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (fastest)', contextWindow: '1M', unverified: true },
];

/** Google Gemini direct. Current models; older lines are shut down or deprecated. */
export const GEMINI_MODELS: AiModelOption[] = [
  { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon (strongest reasoning)', contextWindow: '1M', recommended: true, unverified: true },
  { id: 'gemini-4-neon', name: 'Gemini 4 Neon (fast, frontier)', contextWindow: '1M', unverified: true },
  { id: 'gemini-helium', name: 'Gemini Helium (high volume)', contextWindow: '1M', unverified: true },
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', contextWindow: '1M', unverified: true },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite (cheapest)', contextWindow: '1M', unverified: true },
];

export const PROVIDER_MODELS_MAP: Record<string, AiModelOption[]> = {
  openrouter: [...OPENROUTER_MODELS, ...OPENROUTER_FREE_MODELS],
  openai: OPENAI_MODELS,
  anthropic: ANTHROPIC_MODELS,
  gemini: GEMINI_MODELS,
};
