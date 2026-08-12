import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error || !code) {
    const errorUrl = new URL('/?auth_error=' + (error || 'no_code'), request.url);
    return NextResponse.redirect(errorUrl);
  }

  try {
    const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('GitHub OAuth client environment variables missing');
    }

    // Exchange authorization code for access token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error || !tokenData.access_token) {
      const errorUrl = new URL('/?auth_error=' + (tokenData.error || 'token_exchange_failed'), request.url);
      return NextResponse.redirect(errorUrl);
    }

    const accessToken = tokenData.access_token;

    // Fetch user profile from GitHub API
    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'GoCodar-App',
      },
    });

    const ghUser = await userResponse.json();

    if (!ghUser || !ghUser.login) {
      const errorUrl = new URL('/?auth_error=profile_fetch_failed', request.url);
      return NextResponse.redirect(errorUrl);
    }

    // Construct authenticated user profile
    const userProfile = {
      id: `gh_${ghUser.id}`,
      email: ghUser.email || `${ghUser.login}@users.noreply.github.com`,
      fullName: ghUser.name || ghUser.login,
      avatarUrl: ghUser.avatar_url,
      githubConnected: true,
      githubUsername: ghUser.login,
      githubAccessToken: accessToken,
      aiKeyConnected: false,
      supabaseConnected: false,
      planId: 'free',
      isOnboarded: true,
    };

    // Redirect to /app workspace passing serialized profile payload
    const redirectUrl = new URL('/app', request.url);
    redirectUrl.searchParams.set('gh_session', Buffer.from(JSON.stringify(userProfile)).toString('base64'));

    return NextResponse.redirect(redirectUrl);
  } catch (err: any) {
    const errorUrl = new URL('/?auth_error=' + encodeURIComponent(err.message || 'unknown'), request.url);
    return NextResponse.redirect(errorUrl);
  }
}
