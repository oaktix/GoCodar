import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getDeploymentAdapter } from '@/lib/deployment/factory';
import { DeploymentConfig, DeploymentProvider } from '@/lib/deployment/types';
import { buildError } from '@/lib/errors';
import { recordAuditEvent } from '@/lib/security/audit';

// POST /api/deploy
// Trigger deployment or rollback
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(buildError('DEPLOYMENT_FAILED', 'Invalid JSON body.'), { status: 400 });
  }

  const { action, provider, token, projectId, teamId, deploymentId, gitRef, approvalToken } = body as {
    action: 'trigger' | 'rollback';
    provider: DeploymentProvider;
    token: string;
    projectId: string;
    teamId?: string;
    deploymentId?: string;
    gitRef?: string;
    approvalToken?: string;
  };

  if (!action || !provider || !token || !projectId) {
    return NextResponse.json(
      buildError('DEPLOYMENT_FAILED', 'action, provider, token, and projectId are required.'),
      { status: 400 },
    );
  }

  // PRD § 30 & § 37: Production deployment / rollback require explicit approval
  if (!approvalToken) {
    return NextResponse.json(
      buildError('PERMISSION_DENIED', 'Deployment action requires explicit user approval (approvalToken missing).'),
      { status: 403 },
    );
  }

  const config: DeploymentConfig = { provider, token, projectId, teamId };

  try {
    const adapter = getDeploymentAdapter(provider);

    if (action === 'trigger') {
      const status = await adapter.triggerDeployment(config, gitRef || 'main');
      await recordAuditEvent({
        eventType: 'DEPLOYMENT_TRIGGERED',
        resource: `${provider}:${projectId}`,
        details: { gitRef, deploymentId: status.id },
      });
      return NextResponse.json({ success: true, status });
    }

    if (action === 'rollback') {
      if (!deploymentId) {
        return NextResponse.json(
          buildError('DEPLOYMENT_FAILED', 'deploymentId is required for rollback.'),
          { status: 400 },
        );
      }
      const status = await adapter.rollback(config, deploymentId);
      await recordAuditEvent({
        eventType: 'DEPLOYMENT_ROLLBACK',
        resource: `${provider}:${projectId}`,
        details: { targetDeploymentId: deploymentId },
      });
      return NextResponse.json({ success: true, status });
    }

    return NextResponse.json(buildError('DEPLOYMENT_FAILED', `Unknown action: ${action}`), { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      buildError('DEPLOYMENT_FAILED', err.message || 'Deployment operation failed'),
      { status: 500 },
    );
  }
}

// GET /api/deploy?provider=...&projectId=...&deploymentId=...  Header: x-provider-token: <token>
// The provider token is a header, never a query parameter (query strings end up in logs).
// Poll status of an ongoing deployment
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { searchParams } = new URL(req.url);
  const provider = searchParams.get('provider') as DeploymentProvider;
  const token = req.headers.get('x-provider-token');
  const projectId = searchParams.get('projectId');
  const teamId = searchParams.get('teamId') || undefined;
  const deploymentId = searchParams.get('deploymentId');

  if (!provider || !token || !projectId || !deploymentId) {
    return NextResponse.json(
      buildError('DEPLOYMENT_FAILED', 'provider, token, projectId, and deploymentId parameters are required.'),
      { status: 400 },
    );
  }

  try {
    const adapter = getDeploymentAdapter(provider);
    const config: DeploymentConfig = { provider, token, projectId, teamId };
    const status = await adapter.getStatus(config, deploymentId);
    return NextResponse.json({ success: true, status });
  } catch (err: any) {
    return NextResponse.json(
      buildError('DEPLOYMENT_FAILED', err.message || 'Failed to fetch deployment status'),
      { status: 500 },
    );
  }
}
