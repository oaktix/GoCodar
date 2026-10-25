import { NextRequest, NextResponse } from 'next/server';
import { getAIProviderAdapter } from '@/lib/ai/factory';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const provider = (searchParams.get('provider') || 'openrouter').toLowerCase();
    const clientKey = req.headers.get('x-ai-key') || searchParams.get('apiKey') || '';

    // 1. Get corresponding adapter
    let adapter;
    try {
      adapter = getAIProviderAdapter(provider);
    } catch {
      return NextResponse.json(
        { success: false, error: `Unsupported AI provider: ${provider}` },
        { status: 400 }
      );
    }

    // 2. Fetch live models in real time from provider
    const rawModels = await adapter.listModels(clientKey || undefined);

    // 3. Normalize into AiModelOption shape
    let models: AiModelOption[] = [];

    if (rawModels && rawModels.length > 0) {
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

    // 4. If upstream returned empty, fallback gracefully to known models
    if (models.length === 0) {
      models = PROVIDER_MODELS_MAP[provider] || [];
    }

    const response = NextResponse.json({
      success: true,
      provider,
      count: models.length,
      models,
      timestamp: Date.now(),
    });

    if (!clientKey) {
      response.headers.set(
        'Cache-Control',
        'public, s-maxage=60, stale-while-revalidate=300'
      );
    }

    return response;
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Failed to fetch provider models in real time',
        models: [],
      },
      { status: 500 }
    );
  }
}
