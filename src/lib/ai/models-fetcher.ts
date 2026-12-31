import { AiModelOption, PROVIDER_MODELS_MAP } from './models';
import { UiError, describeUiError, uiErrorFromResponse, uiErrorFromUnknown } from '@/lib/errors/ui-errors';

export interface ProviderModelsResult {
  models: AiModelOption[];
  /** live = provider list; static = offline fallback (unverified); none = nothing usable */
  source: 'live' | 'static' | 'none';
  error?: UiError;
}

// Keyless catalog results are safe to cache briefly. Keyed results are never cached,
// so a changed or revoked key is always re-checked.
const keylessCache: Record<string, { models: AiModelOption[]; timestamp: number }> = {};
const KEYLESS_TTL_MS = 60 * 1000;

/**
 * Fetch models for a provider, with explicit status. Used by UI surfaces that need to
 * show an error or a "static list" notice instead of silently falling back.
 */
export async function fetchProviderModels(
  provider: string = 'openrouter',
  apiKey?: string,
  forceRefresh = false
): Promise<ProviderModelsResult> {
  const normProvider = provider.toLowerCase();
  const key = apiKey?.trim() || '';

  if (!key && !forceRefresh) {
    const entry = keylessCache[normProvider];
    if (entry && Date.now() - entry.timestamp < KEYLESS_TTL_MS && entry.models.length > 0) {
      return { models: entry.models, source: 'live' };
    }
  }

  try {
    const res = await fetch(`/api/ai/models?provider=${encodeURIComponent(normProvider)}`, {
      headers: key ? { 'x-ai-key': key } : {},
      cache: forceRefresh || key ? 'no-store' : 'default',
    });

    if (!res.ok) {
      // Rejected key or provider failure: show the error, do NOT show a list that implies the key works.
      return { models: [], source: 'none', error: await uiErrorFromResponse(res) };
    }

    const data = await res.json();
    const models: AiModelOption[] = Array.isArray(data?.models) ? data.models : [];
    if (models.length === 0) {
      return { models: [], source: 'none', error: describeUiError('MODEL_UNAVAILABLE', 'The provider returned no models for this key.') };
    }

    if (!key) keylessCache[normProvider] = { models, timestamp: Date.now() };
    return { models, source: data.source === 'static' ? 'static' : 'live' };
  } catch (err) {
    // Network failure: offer the static list, clearly marked, plus the error.
    const fallback = (PROVIDER_MODELS_MAP[normProvider] || []).map((m) => ({ ...m, unverified: true }));
    return {
      models: fallback,
      source: fallback.length > 0 ? 'static' : 'none',
      error: uiErrorFromUnknown(err),
    };
  }
}

/** Back-compat wrapper: returns just the list. Prefer fetchProviderModels in new code. */
export async function fetchLiveProviderModels(
  provider: string = 'openrouter',
  apiKey?: string,
  forceRefresh: boolean = false
): Promise<AiModelOption[]> {
  const result = await fetchProviderModels(provider, apiKey, forceRefresh);
  return result.models;
}

/**
 * Check a key before saving it. Returns null when valid, or a UiError explaining why not.
 * Uses the same server route, so it exercises the real provider endpoint.
 */
export async function validateProviderKey(provider: string, apiKey: string): Promise<UiError | null> {
  const result = await fetchProviderModels(provider, apiKey, true);
  if (result.error && result.source === 'none') return result.error;
  if (result.error && result.source === 'static') {
    // Could not reach the server to check the key: do not claim it is valid.
    return result.error;
  }
  return null;
}
