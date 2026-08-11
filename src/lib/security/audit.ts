/**
 * Audit Logger Service
 * Records security-sensitive operations (credential storage, git pushes, deployments, memory updates).
 */

export interface AuditEvent {
  id: string;
  eventType: 
    | 'CREDENTIAL_STORED'
    | 'CREDENTIAL_DELETED'
    | 'GIT_PUSH'
    | 'GIT_COMMIT'
    | 'DEPLOYMENT_TRIGGERED'
    | 'DEPLOYMENT_ROLLBACK'
    | 'MEMORY_UPDATE'
    | 'SECRET_DETECTED_BLOCKED';
  resource: string;
  userId?: string;
  ipAddress?: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

const auditLogs: AuditEvent[] = [];

export async function recordAuditEvent(event: Omit<AuditEvent, 'id' | 'timestamp'>): Promise<AuditEvent> {
  const fullEvent: AuditEvent = {
    ...event,
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };

  auditLogs.push(fullEvent);
  // Keep last 1000 in-memory events
  if (auditLogs.length > 1000) {
    auditLogs.shift();
  }

  // Print sanitized log to stdout for server tracing
  console.log(`[AUDIT] [${fullEvent.timestamp}] ${fullEvent.eventType} on ${fullEvent.resource}`);
  return fullEvent;
}

export function getAuditLogs(filter?: { eventType?: string; limit?: number }): AuditEvent[] {
  let logs = [...auditLogs];
  if (filter?.eventType) {
    logs = logs.filter(l => l.eventType === filter.eventType);
  }
  const limit = filter?.limit || 50;
  return logs.slice(-limit).reverse();
}
