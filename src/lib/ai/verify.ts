import { OPENAI_COMPATIBLE_ENDPOINTS } from './defaults';
import { openAiCompatParams, anthropicParams } from './request-params';

/**
 * Real availability check for one model with one user's key: a single one-token request.
 * Results are normalised to a small set of statuses with a short, user-safe reason. Provider error
 * bodies are never returned, since they can echo parts of the request.
 */

export type CheckStatus = 'ok' | 'auth' | 'quota' | 'rate_limited' | 'unavailable' | 'unknown';

export interface CheckResult {
  status: CheckStatus;
  reason: string;
}

const REASONS: Record<CheckStatus, string> = {
  ok: 'Works with your key.',
  auth: 'The provider rejected this key.',
  quota: 'Your provider account has no credit or quota left.',
  rate_limited: 'Rate limited right now. Try again shortly.',
  unavailable: 'This model is not available for your account.',
  unknown: 'Could not reach the provider. Try again.',
};

const TIMEOUT_MS = 12_000;

export async function probeModel(provider: string, apiKey: string, model: string): Promise<CheckResult> {
  try {
    const res = await fetchProbe(provider, apiKey, model);
    if (res.ok) return { status: 'ok', reason: REASONS.ok };

    // Read the body only to classify the failure. It is never returned to the caller.
    const text = (await res.text().catch(() => '')).toLowerCase();
    if (res.status === 401 || res.status === 403) return { status: 'auth', reason: REASONS.auth };
    if (res.status === 402 || /insufficient|quota|credit|billing|balance/.test(text)) {
      return { status: 'quota', reason: REASONS.quota };
    }
    if (res.status === 429) {
      return /quota|credit|billing/.test(text)
        ? { status: 'quota', reason: REASONS.quota }
        : { status: 'rate_limited', reason: REASONS.rate_limited };
    }
    if (res.status === 404 || (res.status === 400 && /model|not found|does not exist|unsupported|retired|deprecated/.test(text))) {
      return { status: 'unavailable', reason: REASONS.unavailable };
    }
    if (res.status >= 500) return { status: 'unknown', reason: REASONS.unknown };
    return { status: 'unavailable', reason: REASONS.unavailable };
  } catch {
    return { status: 'unknown', reason: REASONS.unknown };
  }
}

function fetchProbe(provider: string, apiKey: string, model: string): Promise<Response> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  if (provider === 'anthropic') {
    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal,
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ping' }], ...anthropicParams(model), max_tokens: 1 }),
    });
  }

  const endpoint = OPENAI_COMPATIBLE_ENDPOINTS[provider];
  if (!endpoint) throw new Error('unsupported provider');
  // One output token: this checks reachability and access, not a real answer. Parameters per model.
  const params = openAiCompatParams(provider, model);
  const tokenField = 'max_completion_tokens' in params ? { max_completion_tokens: 1 } : { max_tokens: 1 };
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://gocodar.dev';
    headers['X-Title'] = 'GoCodar IDE';
  }
  return fetch(endpoint, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ping' }], ...params, ...tokenField }),
  });
}
