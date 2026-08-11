import { NextRequest, NextResponse } from 'next/server';
import { platformSupabaseAdmin } from '@/lib/supabase/platform-client';
import { buildError } from '@/lib/errors';

// GET /api/health/supabase — Verifies live connectivity to your Supabase project
export async function GET(req: NextRequest) {
  try {
    const { data, error } = await platformSupabaseAdmin
      .from('workspaces')
      .select('count', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json({
        connected: false,
        error: error.message,
        details: 'Failed to query platform DB schema.',
      }, { status: 500 });
    }

    return NextResponse.json({
      connected: true,
      status: 'active',
      url: process.env.NEXT_PUBLIC_SUPABASE_URL,
      message: 'Successfully connected to platform Supabase database.',
    });
  } catch (err: any) {
    return NextResponse.json(
      buildError('CONNECTION_FAILED', err.message || 'Supabase connection failed.'),
      { status: 500 },
    );
  }
}
