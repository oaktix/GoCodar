export interface AiModelOption {
  id: string;
  name: string;
  category?: string;
  contextWindow?: string;
  isFree?: boolean;
  recommended?: boolean;
}

export const OPENROUTER_MODELS: AiModelOption[] = [
  // ── FREE MODELS ON OPENROUTER ──────────────────────────────────────────
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: '⚡ [FREE] Nvidia: Nemotron 3 Ultra 550B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'nvidia/nemotron-3-super-120b-a12b:free', name: '⚡ [FREE] Nvidia: Nemotron 3 Super 120B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'nvidia/nemotron-3-nano-30b-a3b:free', name: '⚡ [FREE] Nvidia: Nemotron 3 Nano 30B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'google/gemma-4-26b-a4b-it:free', name: '⚡ [FREE] Google: Gemma 4 26B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'google/gemma-4-31b-it:free', name: '⚡ [FREE] Google: Gemma 4 31B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'openai/gpt-oss-20b:free', name: '⚡ [FREE] OpenAI: GPT-OSS 20B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'cohere/north-mini-code:free', name: '⚡ [FREE] Cohere: North Mini Code', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'poolside/laguna-s-2.1:free', name: '⚡ [FREE] Poolside: Laguna S 2.1', category: 'Free Models', contextWindow: '128k', isFree: true },

  // ── PAID / PREMIUM MODELS ON OPENROUTER ────────────────────────────────
  // Anthropic
  { id: 'anthropic/claude-sonnet-4.6', name: 'Anthropic: Claude Sonnet 4.6 (Recommended)', category: 'Anthropic', contextWindow: '1M' },
  { id: 'anthropic/claude-sonnet-5', name: 'Anthropic: Claude Sonnet 5', category: 'Anthropic', contextWindow: '1M' },
  { id: 'anthropic/claude-opus-4', name: 'Anthropic: Claude Opus 4', category: 'Anthropic', contextWindow: '200k' },
  { id: 'anthropic/claude-opus-4.5', name: 'Anthropic: Claude Opus 4.5', category: 'Anthropic', contextWindow: '200k' },
  { id: 'anthropic/claude-opus-5', name: 'Anthropic: Claude Opus 5', category: 'Anthropic', contextWindow: '1M' },

  // OpenAI
  { id: 'openai/gpt-4o', name: 'OpenAI: GPT-4o (Omni)', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o Mini', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-4-turbo', name: 'OpenAI: GPT-4 Turbo', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-3.5-turbo', name: 'OpenAI: GPT-3.5 Turbo', category: 'OpenAI', contextWindow: '16k' },

  // DeepSeek
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek V3 (Chat)', category: 'DeepSeek', contextWindow: '64k' },
  { id: 'deepseek/deepseek-r1', name: 'DeepSeek: DeepSeek R1 (Reasoning)', category: 'DeepSeek', contextWindow: '64k' },

  // Meta Llama
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Meta: Llama 3.3 70B Instruct', category: 'Meta', contextWindow: '128k' },
  { id: 'meta-llama/llama-3.1-70b-instruct', name: 'Meta: Llama 3.1 70B Instruct', category: 'Meta', contextWindow: '128k' },
  { id: 'meta-llama/llama-3.1-8b-instruct', name: 'Meta: Llama 3.1 8B Instruct', category: 'Meta', contextWindow: '128k' },

  // Qwen (Alibaba)
  { id: 'qwen/qwen-2.5-coder-32b-instruct', name: 'Qwen: Qwen 2.5 Coder 32B Instruct', category: 'Qwen', contextWindow: '128k' },
  { id: 'qwen/qwen-2.5-72b-instruct', name: 'Qwen: Qwen 2.5 72B Instruct', category: 'Qwen', contextWindow: '128k' },
];

export const OPENAI_MODELS: AiModelOption[] = [
  { id: 'gpt-4o', name: 'GPT-4o (Omni Flagship)', contextWindow: '128k' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Fast & Cheap)', contextWindow: '128k' },
  { id: 'o1-preview', name: 'o1 Preview (Reasoning)', contextWindow: '128k' },
  { id: 'o1-mini', name: 'o1 Mini (Fast Reasoning)', contextWindow: '128k' },
  { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', contextWindow: '128k' },
  { id: 'gpt-4', name: 'GPT-4 (Original)', contextWindow: '8k' },
  { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', contextWindow: '16k' },
];

export const ANTHROPIC_MODELS: AiModelOption[] = [
  { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet (Oct 2024)', contextWindow: '200k' },
  { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', contextWindow: '200k' },
  { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', contextWindow: '200k' },
  { id: 'claude-3-sonnet-20240229', name: 'Claude 3 Sonnet', contextWindow: '175k' },
  { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', contextWindow: '200k' },
];

export const GEMINI_MODELS: AiModelOption[] = [
  { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash (Experimental)', contextWindow: '1M' },
  { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro', contextWindow: '2M' },
  { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash', contextWindow: '1M' },
  { id: 'gemini-1.5-flash-8b', name: 'Gemini 1.5 Flash 8B', contextWindow: '1M' },
];

export const PROVIDER_MODELS_MAP: Record<string, AiModelOption[]> = {
  openrouter: OPENROUTER_MODELS,
  openai: OPENAI_MODELS,
  anthropic: ANTHROPIC_MODELS,
  gemini: GEMINI_MODELS,
};
