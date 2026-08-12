export interface AiModelOption {
  id: string;
  name: string;
  category?: string;
  contextWindow?: string;
  isFree?: boolean;
}

export const OPENROUTER_MODELS: AiModelOption[] = [
  // ── FREE MODELS ON OPENROUTER ──────────────────────────────────────────
  { id: 'google/gemini-2.0-flash-exp:free', name: '⚡ [FREE] Google: Gemini 2.0 Flash Exp', category: 'Free Models', contextWindow: '1M', isFree: true },
  { id: 'google/gemini-flash-1.5-exp:free', name: '⚡ [FREE] Google: Gemini 1.5 Flash Exp', category: 'Free Models', contextWindow: '1M', isFree: true },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', name: '⚡ [FREE] Meta: Llama 3.3 70B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'meta-llama/llama-3.1-405b-instruct:free', name: '⚡ [FREE] Meta: Llama 3.1 405B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'meta-llama/llama-3.1-70b-instruct:free', name: '⚡ [FREE] Meta: Llama 3.1 70B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'meta-llama/llama-3.1-8b-instruct:free', name: '⚡ [FREE] Meta: Llama 3.1 8B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'deepseek/deepseek-r1:free', name: '⚡ [FREE] DeepSeek: R1 (Reasoning)', category: 'Free Models', contextWindow: '64k', isFree: true },
  { id: 'deepseek/deepseek-chat:free', name: '⚡ [FREE] DeepSeek: V3 (Chat)', category: 'Free Models', contextWindow: '64k', isFree: true },
  { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: '⚡ [FREE] Qwen: Qwen 2.5 Coder 32B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'qwen/qwen-2.5-72b-instruct:free', name: '⚡ [FREE] Qwen: Qwen 2.5 72B Instruct', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'mistralai/mistral-7b-instruct:free', name: '⚡ [FREE] Mistral: Mistral 7B Instruct', category: 'Free Models', contextWindow: '32k', isFree: true },
  { id: 'nvidia/llama-3.1-nemotron-70b-instruct:free', name: '⚡ [FREE] Nvidia: Llama 3.1 Nemotron 70B', category: 'Free Models', contextWindow: '128k', isFree: true },
  { id: 'sophosympatheia/rogue-rose-103b-v0.2:free', name: '⚡ [FREE] Rogue Rose 103B', category: 'Free Models', contextWindow: '4k', isFree: true },
  { id: 'huggingfaceh4/zephyr-7b-beta:free', name: '⚡ [FREE] HuggingFace: Zephyr 7B', category: 'Free Models', contextWindow: '4k', isFree: true },

  // ── PAID / PREMIUM MODELS ─────────────────────────────────────────────
  // Anthropic
  { id: 'anthropic/claude-3.5-sonnet', name: 'Anthropic: Claude 3.5 Sonnet (Recommended)', category: 'Anthropic', contextWindow: '200k' },
  { id: 'anthropic/claude-3-5-haiku', name: 'Anthropic: Claude 3.5 Haiku', category: 'Anthropic', contextWindow: '200k' },
  { id: 'anthropic/claude-3-opus', name: 'Anthropic: Claude 3 Opus', category: 'Anthropic', contextWindow: '200k' },
  { id: 'anthropic/claude-3-sonnet', name: 'Anthropic: Claude 3 Sonnet', category: 'Anthropic', contextWindow: '175k' },
  { id: 'anthropic/claude-3-haiku', name: 'Anthropic: Claude 3 Haiku', category: 'Anthropic', contextWindow: '200k' },
  
  // OpenAI
  { id: 'openai/gpt-4o', name: 'OpenAI: GPT-4o (Omni)', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o Mini', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-4-turbo', name: 'OpenAI: GPT-4 Turbo', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/gpt-4', name: 'OpenAI: GPT-4', category: 'OpenAI', contextWindow: '8k' },
  { id: 'openai/gpt-3.5-turbo', name: 'OpenAI: GPT-3.5 Turbo', category: 'OpenAI', contextWindow: '16k' },
  { id: 'openai/o1-preview', name: 'OpenAI: o1 Preview (Reasoning)', category: 'OpenAI', contextWindow: '128k' },
  { id: 'openai/o1-mini', name: 'OpenAI: o1 Mini (Reasoning)', category: 'OpenAI', contextWindow: '128k' },

  // Google Gemini
  { id: 'google/gemini-pro-1.5', name: 'Google: Gemini 1.5 Pro', category: 'Google', contextWindow: '2M' },
  { id: 'google/gemini-flash-1.5', name: 'Google: Gemini 1.5 Flash', category: 'Google', contextWindow: '1M' },
  { id: 'google/gemini-flash-1.5-8b', name: 'Google: Gemini 1.5 Flash 8B', category: 'Google', contextWindow: '1M' },

  // DeepSeek
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek V3 (Chat)', category: 'DeepSeek', contextWindow: '64k' },
  { id: 'deepseek/deepseek-r1', name: 'DeepSeek: DeepSeek R1 (Reasoning)', category: 'DeepSeek', contextWindow: '64k' },
  { id: 'deepseek/deepseek-coder', name: 'DeepSeek: DeepSeek Coder V2.5', category: 'DeepSeek', contextWindow: '128k' },

  // Meta Llama 3 & 3.3
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Meta: Llama 3.3 70B Instruct', category: 'Meta', contextWindow: '128k' },
  { id: 'meta-llama/llama-3.1-405b-instruct', name: 'Meta: Llama 3.1 405B Instruct', category: 'Meta', contextWindow: '128k' },
  { id: 'meta-llama/llama-3.1-70b-instruct', name: 'Meta: Llama 3.1 70B Instruct', category: 'Meta', contextWindow: '128k' },
  { id: 'meta-llama/llama-3.1-8b-instruct', name: 'Meta: Llama 3.1 8B Instruct', category: 'Meta', contextWindow: '128k' },

  // Mistral AI
  { id: 'mistralai/codestral-2501', name: 'Mistral: Codestral 2501 (Coding)', category: 'Mistral', contextWindow: '256k' },
  { id: 'mistralai/mistral-large', name: 'Mistral: Mistral Large 2', category: 'Mistral', contextWindow: '128k' },
  { id: 'mistralai/pixtral-12b', name: 'Mistral: Pixtral 12B (Vision)', category: 'Mistral', contextWindow: '128k' },

  // Qwen (Alibaba)
  { id: 'qwen/qwen-2.5-coder-32b-instruct', name: 'Qwen: Qwen 2.5 Coder 32B Instruct', category: 'Qwen', contextWindow: '128k' },
  { id: 'qwen/qwen-2.5-72b-instruct', name: 'Qwen: Qwen 2.5 72B Instruct', category: 'Qwen', contextWindow: '128k' },

  // Cohere
  { id: 'cohere/command-r-plus', name: 'Cohere: Command R+', category: 'Cohere', contextWindow: '128k' },

  // Perplexity
  { id: 'perplexity/sonar-reasoning', name: 'Perplexity: Sonar Reasoning', category: 'Perplexity', contextWindow: '128k' },
  { id: 'perplexity/sonar-pro', name: 'Perplexity: Sonar Pro', category: 'Perplexity', contextWindow: '200k' },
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
  { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet (New Oct 2024)', contextWindow: '200k' },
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
  { id: 'gemini-1.0-pro', name: 'Gemini 1.0 Pro', contextWindow: '32k' },
];

export const PROVIDER_MODELS_MAP: Record<string, AiModelOption[]> = {
  openrouter: OPENROUTER_MODELS,
  openai: OPENAI_MODELS,
  anthropic: ANTHROPIC_MODELS,
  gemini: GEMINI_MODELS,
};
