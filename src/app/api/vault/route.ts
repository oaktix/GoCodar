import { NextRequest, NextResponse } from 'next/server';
import { storeVaultCredential, listVaultCredentialsSafe, deleteVaultCredential } from '@/lib/security/vault';
import { buildError } from '@/lib/errors';
import { recordAuditEvent, getAuditLogs } from '@/lib/security/audit';
import { scanForSecrets } from '@/lib/security/scanner';

// GET /api/vault — List all credential connection metadata (masked) or audit logs
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const view = searchParams.get('view');

  if (view === 'audit') {
    const logs = getAuditLogs({ limit: 50 });
    return NextResponse.json({ success: true, logs });
  }

  const credentials = listVaultCredentialsSafe();
  return NextResponse.json({ success: true, credentials });
}

// POST /api/vault — Add or update an encrypted BYOK credential
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(buildError('PROVIDER_AUTH_ERROR', 'Invalid JSON body.'), { status: 400 });
  }

  const { connectionId, provider, label, apiKey } = body as {
    connectionId: string;
    provider: any;
    label: string;
    apiKey: string;
  };

  if (!connectionId || !provider || !label || !apiKey) {
    return NextResponse.json(
      buildError('PROVIDER_AUTH_ERROR', 'connectionId, provider, label, and apiKey are required.'),
      { status: 400 },
    );
  }

  try {
    const record = storeVaultCredential({ connectionId, provider, label, apiKey });
    await recordAuditEvent({
      eventType: 'CREDENTIAL_STORED',
      resource: `${provider}:${connectionId}`,
      details: { label, maskedKey: record.maskedKey },
    });

    return NextResponse.json({
      success: true,
      credential: {
        connectionId: record.connectionId,
        provider: record.provider,
        label: record.label,
        maskedKey: record.maskedKey,
        updatedAt: record.updatedAt,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      buildError('PROVIDER_AUTH_ERROR', err.message || 'Failed to store vault credential.'),
      { status: 500 },
    );
  }
}

// DELETE /api/vault?connectionId=... — Remove a stored credential
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const connectionId = searchParams.get('connectionId');

  if (!connectionId) {
    return NextResponse.json(
      buildError('PROVIDER_AUTH_ERROR', 'connectionId query parameter is required.'),
      { status: 400 },
    );
  }

  const deleted = deleteVaultCredential(connectionId);
  if (deleted) {
    await recordAuditEvent({
      eventType: 'CREDENTIAL_DELETED',
      resource: connectionId,
    });
  }

  return NextResponse.json({ success: deleted });
}
