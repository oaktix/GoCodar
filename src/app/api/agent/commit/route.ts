import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { repo, branch = 'main', path, content, githubToken, message } = await req.json();

    if (!repo || !path || !content || !githubToken) {
      return NextResponse.json({ error: 'repo, path, content, githubToken are required' }, { status: 400 });
    }

    const headers = {
      Authorization: `Bearer ${githubToken}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    };

    // Get current file SHA (needed for updates)
    let sha: string | undefined;
    try {
      const existingRes = await fetch(
        `https://api.github.com/repos/${repo}/contents/${path}?ref=${branch}`,
        { headers }
      );
      if (existingRes.ok) {
        const existingData = await existingRes.json();
        sha = existingData.sha;
      }
    } catch {}

    // Encode content to base64
    const encoder = new TextEncoder();
    const bytes = encoder.encode(content);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    const encodedContent = btoa(binary);

    const commitRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${path}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: message || `agent: update ${path} via GoCodar AI`,
          content: encodedContent,
          sha,
          branch,
        }),
      }
    );

    if (!commitRes.ok) {
      const errText = await commitRes.text();
      return NextResponse.json({ error: errText }, { status: commitRes.status });
    }

    const commitData = await commitRes.json();
    return NextResponse.json({
      success: true,
      sha: commitData.content?.sha,
      commitSha: commitData.commit?.sha,
      path,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
