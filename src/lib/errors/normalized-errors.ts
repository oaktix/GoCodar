export type ErrorCategory =
  | 'AI_PROVIDER_ERROR'
  | 'AI_QUOTA_ERROR'
  | 'INVALID_API_KEY'
  | 'GITHUB_ERROR'
  | 'GITHUB_PERMISSION_ERROR'
  | 'SANDBOX_ERROR'
  | 'SANDBOX_TIMEOUT'
  | 'SANDBOX_RESOURCE_LIMIT'
  | 'BUILD_ERROR'
  | 'TEST_ERROR'
  | 'LINT_ERROR'
  | 'STORAGE_ERROR'
  | 'SUPABASE_ERROR'
  | 'PLAN_LIMIT_ERROR'
  | 'INTERNAL_ERROR';

export interface NormalizedErrorPayload {
  category: ErrorCategory;
  title: string;
  message: string;
  remedy?: string;
  technicalDetails?: string;
  source: 'platform' | 'ai_provider' | 'sandbox' | 'github' | 'storage' | 'build';
}

export class NormalizedError extends Error {
  public payload: NormalizedErrorPayload;

  constructor(payload: NormalizedErrorPayload) {
    super(payload.message);
    this.name = 'NormalizedError';
    this.payload = payload;
  }
}

export function formatErrorUX(error: unknown): NormalizedErrorPayload {
  if (error instanceof NormalizedError) {
    return error.payload;
  }

  const errMessage = (error as any)?.message || String(error);

  if (errMessage.includes('quota') || errMessage.includes('rate limit')) {
    return {
      category: 'AI_QUOTA_ERROR',
      title: 'AI Provider Quota Exhausted',
      message: 'Your AI provider rejected this request because your provider quota has been exhausted.',
      remedy: 'Check your AI provider account billing status or switch to another active provider connection.',
      source: 'ai_provider',
    };
  }

  if (errMessage.includes('plan limit') || errMessage.includes('Plan limit')) {
    return {
      category: 'PLAN_LIMIT_ERROR',
      title: 'Plan Limit Reached',
      message: "You've reached your plan's execution allowance for this period.",
      remedy: 'Upgrade to Builder or Pro to expand your execution allowance.',
      source: 'platform',
    };
  }

  return {
    category: 'INTERNAL_ERROR',
    title: 'Unexpected Execution Failure',
    message: errMessage || 'An unexpected error occurred during execution.',
    remedy: 'Retry the action or check system logs.',
    source: 'platform',
  };
}
