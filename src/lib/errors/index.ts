/**
 * Structured error system for GoCodar.
 *
 * Every runtime failure is described as an AppError with:
 *  - code: machine-readable category
 *  - title: human-readable short title
 *  - message: detailed explanation
 *  - recoverable: whether the user or agent can self-recover
 *  - actions: suggested recovery actions
 *  - meta: optional extra context (affected files, attempt count, etc.)
 */

// ─── Error Codes ─────────────────────────────────────────────────────────────

export type ErrorCode =
  // AI provider errors
  | 'PROVIDER_AUTH_ERROR'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'PROVIDER_RATE_LIMIT'
  | 'PROVIDER_UNAVAILABLE'
  // Build / Test / Lint
  | 'BUILD_FAILED'
  | 'TEST_FAILED'
  | 'LINT_FAILED'
  // Git
  | 'GIT_AUTH_ERROR'
  | 'GIT_PUSH_FAILED'
  | 'GIT_CONFLICT'
  // Sandbox
  | 'SANDBOX_TIMEOUT'
  | 'SANDBOX_FAILURE'
  // Deployment
  | 'DEPLOYMENT_FAILED'
  // Security
  | 'SECRET_DETECTED'
  // Permissions
  | 'PERMISSION_DENIED'
  // Connectivity
  | 'CONNECTION_FAILED'
  // User actions
  | 'USER_CANCELLED'
  // Generic
  | 'UNKNOWN_ERROR';

// ─── Recovery Action Labels ───────────────────────────────────────────────────

export type RecoveryAction =
  | 'switch_model'
  | 'switch_provider'
  | 'retry'
  | 'review_changes'
  | 'cancel'
  | 'continue_fixing'
  | 'resolve_conflict'
  | 'remove_secret'
  | 'check_credentials'
  | 'contact_support';

// ─── AppError Shape ───────────────────────────────────────────────────────────

export interface AppError {
  code: ErrorCode;
  title: string;
  message: string;
  recoverable: boolean;
  actions: RecoveryAction[];
  meta?: {
    affectedFiles?: string[];
    attempts?: number;
    cause?: string;
    [key: string]: unknown;
  };
}

// ─── Factory Functions ────────────────────────────────────────────────────────

export function buildError(
  code: ErrorCode,
  message: string,
  meta?: AppError['meta'],
): AppError {
  const catalog: Record<ErrorCode, Pick<AppError, 'title' | 'recoverable' | 'actions'>> = {
    PROVIDER_AUTH_ERROR: {
      title: 'AI provider authentication failed',
      recoverable: true,
      actions: ['check_credentials', 'switch_provider'],
    },
    PROVIDER_QUOTA_EXCEEDED: {
      title: 'AI provider quota exhausted',
      recoverable: true,
      actions: ['switch_model', 'switch_provider', 'retry'],
    },
    PROVIDER_RATE_LIMIT: {
      title: 'AI provider rate limit hit',
      recoverable: true,
      actions: ['retry', 'switch_model'],
    },
    PROVIDER_UNAVAILABLE: {
      title: 'AI provider unavailable',
      recoverable: true,
      actions: ['retry', 'switch_provider'],
    },
    BUILD_FAILED: {
      title: 'Build failed',
      recoverable: true,
      actions: ['continue_fixing', 'review_changes', 'cancel'],
    },
    TEST_FAILED: {
      title: 'Tests failed',
      recoverable: true,
      actions: ['continue_fixing', 'review_changes', 'cancel'],
    },
    LINT_FAILED: {
      title: 'Lint check failed',
      recoverable: true,
      actions: ['continue_fixing', 'review_changes', 'cancel'],
    },
    GIT_AUTH_ERROR: {
      title: 'Git authentication error',
      recoverable: true,
      actions: ['check_credentials'],
    },
    GIT_PUSH_FAILED: {
      title: 'Git push failed',
      recoverable: true,
      actions: ['retry', 'review_changes'],
    },
    GIT_CONFLICT: {
      title: 'Git merge conflict detected',
      recoverable: true,
      actions: ['resolve_conflict', 'cancel'],
    },
    SANDBOX_TIMEOUT: {
      title: 'Execution timed out',
      recoverable: false,
      actions: ['retry', 'cancel'],
    },
    SANDBOX_FAILURE: {
      title: 'Sandbox execution failed',
      recoverable: false,
      actions: ['retry', 'cancel'],
    },
    DEPLOYMENT_FAILED: {
      title: 'Deployment failed',
      recoverable: true,
      actions: ['retry', 'review_changes', 'cancel'],
    },
    SECRET_DETECTED: {
      title: 'Secret or credential detected in output',
      recoverable: true,
      actions: ['remove_secret', 'review_changes'],
    },
    PERMISSION_DENIED: {
      title: 'Permission denied',
      recoverable: false,
      actions: ['check_credentials', 'contact_support'],
    },
    CONNECTION_FAILED: {
      title: 'Network connection failed',
      recoverable: true,
      actions: ['retry', 'check_credentials'],
    },
    USER_CANCELLED: {
      title: 'Operation cancelled by user',
      recoverable: false,
      actions: [],
    },
    UNKNOWN_ERROR: {
      title: 'An unexpected error occurred',
      recoverable: false,
      actions: ['retry', 'contact_support'],
    },
  };

  const entry = catalog[code] ?? catalog.UNKNOWN_ERROR;

  return {
    code,
    title: entry.title,
    message,
    recoverable: entry.recoverable,
    actions: entry.actions,
    meta,
  };
}

/** Convert any caught JS error into an AppError. */
export function toAppError(err: unknown, fallbackCode: ErrorCode = 'UNKNOWN_ERROR'): AppError {
  if (err && typeof err === 'object' && 'code' in err && 'title' in err) {
    return err as AppError;
  }
  const message = err instanceof Error ? err.message : String(err);
  return buildError(fallbackCode, message);
}
