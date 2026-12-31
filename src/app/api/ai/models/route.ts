import { NextRequest, NextResponse } from 'next/server';
import { getAIProviderAdapter } from '@/lib/ai/factory';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { isRetiredModelSlug } from '@/lib/ai/defaults';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUPPORTED = ['openrouter', 'openai', 'anthropic', 'gemini'];

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message }, models: [] },
    { status, headers: { 'Cache-Control': 'no-store' } }
  );
}

/**
 * GET /api/ai/models?provider=<id>
 * Key goes in the `x-ai-key` header only (never the query string, which leaks into logs).
 *
 * - With a key: the key is validated first. A rejected key returns 401 PROVIDER_AUTH_ERROR
 *   instead of a silent static list, so the UI can tell the user the key is bad.
 * - Without a key: the public catalog is returned where the provider offers one (OpenRouter).
 * - `source` tells the UI whether the list is live or a static fallback.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const provider = (searchParams.get('provider') || 'openrouter').toLowerCase();
    const clientKey = (req.headers.get('x-ai-key') || '').trim();

    if (!SUPPORTED.includes(provider)) {
      return errorResponse(400, 'INTERNAL_ERROR', `Unsupported AI provider: ${provider}`);
    }

    const adapter = getAIProviderAdapter(provider);

    if (clientKey) {
      const valid = await adapter.validateCredential(clientKey);
      if (!valid) {
        return errorResponse(401, 'PROVIDER_AUTH_ERROR', 'The provider did not accept this key.');
      }
    }

    const rawModels = await adapter.listModels(clientKey || undefined);

    let models: AiModelOption[] = [];
    // Only OpenRouter exposes a public catalog. Other providers without a key get the built-in list.
    const keylessWithoutCatalog = !clientKey && provider !== 'openrouter';
    if (rawModels && rawModels.length > 0 && !keylessWithoutCatalog) {
      models = rawModels.map((m) => {
        const vendor = m.id.includes('/') ? m.id.split('/')[0] : provider;
        const isFree = m.id.endsWith(':free');
        const contextStr = m.contextWindow
          ? m.contextWindow >= 1000000
            ? `${(m.contextWindow / 1000000).toFixed(1).replace('.0', '')}M`
            : `${Math.round(m.contextWindow / 1000)}k`
          : undefined;

        return {
          id: m.id,
          name: m.name || m.id,
          category: isFree ? 'free' : vendor.toLowerCase(),
          contextWindow: contextStr,
          isFree,
        };
      });
    }

    // Never offer a model the provider has retired, even if the live list still includes it.
    models = models.filter((m) => !isRetiredModelSlug(m.id, provider));

    // Live list came back empty (or no key was given): use the static fallback and say so.
    let source: 'live' | 'static' = 'live';
    if (models.length === 0 || keylessWithoutCatalog) {
      models = (PROVIDER_MODELS_MAP[provider] || []).map((m) => ({ ...m, unverified: true }));
      source = 'static';
    }

    const response = NextResponse.json({
      success: true,
      provider,
      source,
      count: models.length,
      models,
      timestamp: Date.now(),
    });

    if (!clientKey) {
      response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    } else {
      response.headers.set('Cache-Control', 'no-store');
    }
    return response;
  } catch (err: unknown) {
    // Log server-side only; never echo provider payloads or keys to the client.
    console.error('[api/ai/models] failed', err instanceof Error ? err.message : 'unknown');
    return errorResponse(500, 'PROVIDER_UNAVAILABLE', 'Could not load models right now. Try again shortly.');
  }
}
