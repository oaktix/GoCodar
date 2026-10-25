import { AiModelOption, PROVIDER_MODELS_MAP } from './models';

interface CacheEntry {
  models: AiModelOption[];
  timestamp: number;
}

const clientModelCache: Record<string, CacheEntry> = {};
const CACHE_TTL_MS = 60 * 1000; // 1 minute client cache

/**
 * Always fetch current and available models for each AI provider in real time.
 * Automatically handles CORS and caching.
 */
export async function fetchLiveProviderModels(
  provider: string = 'openrouter',
  apiKey?: string,
  forceRefresh: boolean = false
): Promise<AiModelOption[]> {
  const normProvider = provider.toLowerCase();
  const cacheKey = `${normProvider}_${apiKey ? apiKey.slice(0, 8) : 'anon'}`;

  // Check client memory cache if not forced
  if (!forceRefresh && clientModelCache[cacheKey]) {
    const entry = clientModelCache[cacheKey];
    if (Date.now() - entry.timestamp < CACHE_TTL_MS && entry.models.length > 0) {
      return entry.models;
    }
  }

  try {
    const headers: Record<string, string> = {};
    if (apiKey && apiKey.trim()) {
      headers['x-ai-key'] = apiKey.trim();
    }

    const res = await fetch(`/api/ai/models?provider=${encodeURIComponent(normProvider)}`, {
      headers,
      cache: forceRefresh ? 'no-store' : 'default',
    });

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.models) && data.models.length > 0) {
        clientModelCache[cacheKey] = {
          models: data.models,
          timestamp: Date.now(),
        };
        return data.models;
      }
    }
  } catch (err) {
    console.warn(`[ModelsFetcher] Failed to fetch real-time models for ${provider}:`, err);
  }

  // Graceful fallback to static definitions if network is offline
  return PROVIDER_MODELS_MAP[normProvider] || [];
}
