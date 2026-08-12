import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');

  // Construct response redirecting back to app workspace
  const responseUrl = new URL('/app', request.url);

  return NextResponse.redirect(responseUrl);
}
