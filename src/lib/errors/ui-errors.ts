/**
 * Client-safe error mapping. Converts provider, network and API failures into a
 * consistent UI model: what happened, why, what the user can do, and whether their
 * code was affected. Never includes raw stack traces or secrets.
 */

import type { FailureCode } from './failure-codes';

export type UiErrorCode =
  | 'PROVIDER_AUTH_ERROR'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'PROVIDER_RATE_LIMIT'
  | 'PROVIDER_UNAVAILABLE'
  | 'MODEL_UNAVAILABLE'
  | 'CONNECTION_FAILED'
  | 'NOT_CONNECTED'
  | 'PLAN_LIMIT'
  | 'INTERNAL_ERROR';

export type UiErrorAction = 'retry' | 'switch_model' | 'switch_provider' | 'reenter_key' | 'connect_key';

export interface UiError {
  code: UiErrorCode;
  title: string;
  message: string;
  remedy: string;
  /** Whether the user can fix or retry this without support. */
  recoverable: boolean;
  /** Whether the user's repository could have been affected. Agent work lands on a branch, never main. */
  repoAffected: boolean;
  actions: UiErrorAction[];
}

const CATALOG: Record<UiErrorCode, Omit<UiError, 'code'>> = {
  PROVIDER_AUTH_ERROR: {
    title: 'API key was rejected',
    message: 'The AI provider did not accept this key. It may be wrong, revoked, or belong to another provider.',
    remedy: 'Re-enter the key for this provider, or create a new one in the provider dashboard.',
    recoverable: true,
    repoAffected: false,
    actions: ['reenter_key', 'switch_provider'],
  },
  PROVIDER_QUOTA_EXCEEDED: {
    title: 'Provider quota exhausted',
    message: 'Your AI provider account has no credit or quota left for this request.',
    remedy: 'Add credit in your provider account, switch to another model, or switch provider.',
    recoverable: true,
    repoAffected: false,
    actions: ['switch_model', 'switch_provider', 'retry'],
  },
  PROVIDER_RATE_LIMIT: {
    title: 'Rate limit reached',
    message: 'The provider is limiting requests for now. This is temporary.',
    remedy: 'Wait a minute and retry, or switch to a model with a higher limit.',
    recoverable: true,
    repoAffected: false,
    actions: ['retry', 'switch_model'],
  },
  PROVIDER_UNAVAILABLE: {
    title: 'AI provider unavailable',
    message: 'The provider returned a server error or is temporarily down.',
    remedy: 'Retry in a few minutes, or switch to another provider.',
    recoverable: true,
    repoAffected: false,
    actions: ['retry', 'switch_provider'],
  },
  MODEL_UNAVAILABLE: {
    title: 'Model unavailable for this key',
    message: 'The selected model is retired, not enabled for your account, or does not support the features the agent needs.',
    remedy: 'Pick another model from the list. Only models that passed a check with your key are shown.',
    recoverable: true,
    repoAffected: false,
    actions: ['switch_model'],
  },
  CONNECTION_FAILED: {
    title: 'Could not reach the server',
    message: 'The request did not complete. Your connection may be offline or the server is restarting.',
    remedy: 'Check your connection and retry. Your draft and session are kept on this device.',
    recoverable: true,
    repoAffected: false,
    actions: ['retry'],
  },
  NOT_CONNECTED: {
    title: 'Connect an AI key first',
    message: 'The agent needs your own AI provider key before it can run. Platform keys are not used.',
    remedy: 'Add a provider key in Settings. It is encrypted and tested before use.',
    recoverable: true,
    repoAffected: false,
    actions: ['connect_key'],
  },
  PLAN_LIMIT: {
    title: 'Plan limit reached',
    message: "You've reached the execution allowance for this period.",
    remedy: 'Wait for the allowance to reset or upgrade your plan.',
    recoverable: true,
    repoAffected: false,
    actions: [],
  },
  INTERNAL_ERROR: {
    title: 'Unexpected error',
    message: 'Something failed on our side while handling this request.',
    remedy: 'Retry. If it keeps happening, copy the details and report them.',
    recoverable: true,
    repoAffected: false,
    actions: ['retry'],
  },
};

export function describeUiError(code: UiErrorCode, overrideMessage?: string): UiError {
  const base = CATALOG[code];
  return { code, ...base, message: overrideMessage?.trim() ? overrideMessage.trim() : base.message };
}

/** Classify an error message produced by a provider adapter or the agent stream. */
export function classifyErrorText(text: string): UiErrorCode {
  const t = (text || '').toLowerCase();
  if (!t) return 'INTERNAL_ERROR';
  if (/\b(401|403)\b|invalid api key|incorrect api key|unauthorized|invalid x-api-key|authentication/.test(t)) {
    return 'PROVIDER_AUTH_ERROR';
  }
  if (/insufficient[_ ](quota|credit|balance)|quota|billing|payment required|\b402\b|credit/.test(t)) {
    return 'PROVIDER_QUOTA_EXCEEDED';
  }
  if (/\b429\b|rate[- ]?limit|too many requests/.test(t)) {
    return 'PROVIDER_RATE_LIMIT';
  }
  if (/\b404\b|model.*(not found|does not exist|retired|deprecated)|no endpoints?/.test(t)) {
    return 'MODEL_UNAVAILABLE';
  }
  if (/\b5\d\d\b|overloaded|unavailable|upstream/.test(t)) {
    return 'PROVIDER_UNAVAILABLE';
  }
  if (/failed to fetch|networkerror|network error|econn|timed? ?out|aborted/.test(t)) {
    return 'CONNECTION_FAILED';
  }
  return 'INTERNAL_ERROR';
}

/**
 * Fallback for run events from older engines that send only `error` text, with no code.
 * Maps the text to a FailureCode. "Turn limit reached" is not a failure, so callers must
 * handle it before calling this.
 */
export function classifyFailure(text: string): FailureCode {
  const t = (text || '').toLowerCase();
  if (!t) return 'INTERNAL_ERROR';
  if (/\b403\b|access denied|forbidden|\baccess\b/.test(t)) return 'ACCESS_DENIED';
  if (/\bfile\b.*not found|no such file|\bENOENT\b/i.test(text || '')) return 'FILE_NOT_FOUND';
  if (/\bmodel\b|api error|provider|openrouter/.test(t) && !/\b403\b|\b401\b/.test(t)) return 'MODEL_ERROR';
  if (/\b404\b|not found/.test(t)) return 'REPO_NOT_FOUND';
  if (/\b401\b|unauthorized|bad credentials|\btoken\b/.test(t)) return 'GITHUB_AUTH_FAILED';
  return 'INTERNAL_ERROR';
}

/** Build a UI error from a thrown value or message. */
export function uiErrorFromUnknown(err: unknown): UiError {
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const code = classifyErrorText(message);
  // Do not surface raw provider payloads to users; keep the classified copy.
  return describeUiError(code);
}

/** Parse a standard `{ error: { code, message } }` or `{ success:false, error }` API response. */
export async function uiErrorFromResponse(res: Response): Promise<UiError> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON body */
  }
  const body = (payload && typeof payload === 'object' ? payload : {}) as {
    error?: unknown;
    errorCode?: unknown;
  };
  const errorObj = body.error && typeof body.error === 'object' ? (body.error as { code?: unknown; message?: unknown }) : null;
  const explicit = typeof errorObj?.code === 'string' ? errorObj.code : typeof body.errorCode === 'string' ? body.errorCode : undefined;
  if (explicit && explicit in CATALOG) {
    const serverMessage = typeof errorObj?.message === 'string' ? errorObj.message : undefined;
    return describeUiError(explicit as UiErrorCode, serverMessage);
  }
  if (res.status === 401 || res.status === 403) return describeUiError('PROVIDER_AUTH_ERROR');
  if (res.status === 429) return describeUiError('PROVIDER_RATE_LIMIT');
  if (res.status >= 500) return describeUiError('PROVIDER_UNAVAILABLE');
  return describeUiError(classifyErrorText(typeof body.error === 'string' ? body.error : ''));
}
