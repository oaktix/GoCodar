/**
 * Shared contract for run failures. The engine emits a code, and the chat UI renders the title,
 * cause, and next step from this table. Keep copy in sentence case. No jargon the user can't act on.
 */

export const FAILURE_CODES = [
  'APP_NOT_CONFIGURED',
  'APP_NOT_INSTALLED',
  'APP_PENDING_APPROVAL',
  'GITHUB_AUTH_FAILED',
  'ACCESS_DENIED',
  'NO_PUSH_PERMISSION',
  'REPO_NOT_FOUND',
  'FILE_NOT_FOUND',
  'WRITE_REJECTED',
  'BRANCH_CREATE_FAILED',
  'MODEL_ERROR',
  'RUN_INCOMPLETE',
  'INTERNAL_ERROR',
] as const;

export type FailureCode = (typeof FAILURE_CODES)[number];

export interface FailureInfo {
  code: FailureCode;
  title: string;
  /** What happened, in plain language. */
  cause: string;
  /** The one thing the user can do next. */
  nextStep: string;
  /** When set, the UI shows an action that opens the GitHub App install page. */
  action?: 'install_github_app' | 'open_settings' | 'switch_model' | 'retry';
}

export const FAILURE_INFO: Record<FailureCode, FailureInfo> = {
  APP_NOT_CONFIGURED: {
    code: 'APP_NOT_CONFIGURED',
    title: 'GitHub App is not configured',
    cause: 'The server does not have the GoCodar GitHub App credentials, so it cannot access repositories.',
    nextStep: 'Ask the person who runs this GoCodar deployment to set the GitHub App environment variables.',
  },
  APP_NOT_INSTALLED: {
    code: 'APP_NOT_INSTALLED',
    title: 'Install GoCodar on this repository',
    cause: 'The GoCodar GitHub App is not installed on this repository, so the agent cannot read or write it.',
    nextStep: 'Install the GoCodar app on this repository, then run again.',
    action: 'install_github_app',
  },
  APP_PENDING_APPROVAL: {
    code: 'APP_PENDING_APPROVAL',
    title: 'Waiting for organization approval',
    cause: 'This repository belongs to an organization that has not approved the GoCodar app yet.',
    nextStep: 'Ask an organization owner to approve the GoCodar app, then run again.',
    action: 'install_github_app',
  },
  GITHUB_AUTH_FAILED: {
    code: 'GITHUB_AUTH_FAILED',
    title: 'GitHub rejected the request',
    cause: 'GitHub did not accept the credentials used for this run. The installation may have been removed or suspended.',
    nextStep: 'Check that the GoCodar app is still installed on this repository, then run again.',
    action: 'install_github_app',
  },
  ACCESS_DENIED: {
    code: 'ACCESS_DENIED',
    title: 'No access to this repository',
    cause: 'GitHub denied access to this repository for the GoCodar app.',
    nextStep: 'Give the GoCodar app access to this repository in its GitHub installation settings.',
    action: 'install_github_app',
  },
  NO_PUSH_PERMISSION: {
    code: 'NO_PUSH_PERMISSION',
    title: 'The app can read but not write',
    cause: 'The GoCodar app can see this repository but does not have permission to create branches or commits.',
    nextStep: 'Grant the GoCodar app "Contents: read and write" permission in its GitHub settings.',
    action: 'install_github_app',
  },
  REPO_NOT_FOUND: {
    code: 'REPO_NOT_FOUND',
    title: 'Repository not found',
    cause: 'GitHub could not find this repository. It may have been renamed, deleted, or made private.',
    nextStep: 'Choose the project again from Projects.',
  },
  FILE_NOT_FOUND: {
    code: 'FILE_NOT_FOUND',
    title: 'File not found',
    cause: 'The file does not exist on this branch.',
    nextStep: 'Check the path, or ask the agent to list the folder first.',
  },
  WRITE_REJECTED: {
    code: 'WRITE_REJECTED',
    title: 'GitHub rejected the change',
    cause: 'GitHub refused to save this change. The error is shown below.',
    nextStep: 'Retry the run. If it fails again, check the error text and the branch protection rules.',
    action: 'retry',
  },
  BRANCH_CREATE_FAILED: {
    code: 'BRANCH_CREATE_FAILED',
    title: 'Could not create the agent branch',
    cause: 'The agent needs its own branch so your main branch is never written to directly. Creating it failed.',
    nextStep: 'Check that the GoCodar app has "Contents: read and write" permission, then retry.',
    action: 'retry',
  },
  MODEL_ERROR: {
    code: 'MODEL_ERROR',
    title: 'The AI model returned an error',
    cause: 'The selected model did not complete the request.',
    nextStep: 'Retry, or switch to another model.',
    action: 'switch_model',
  },
  RUN_INCOMPLETE: {
    code: 'RUN_INCOMPLETE',
    title: 'Some steps were not completed',
    cause: 'The run stopped before every planned step finished. Completed steps are saved on the agent branch.',
    nextStep: 'Continue the plan to finish the remaining steps.',
    action: 'retry',
  },
  INTERNAL_ERROR: {
    code: 'INTERNAL_ERROR',
    title: 'Something went wrong',
    cause: 'The run stopped because of an unexpected error on the server.',
    nextStep: 'Retry. If it keeps failing, copy the error text and report it.',
    action: 'retry',
  },
};

export function isFailureCode(value: unknown): value is FailureCode {
  return typeof value === 'string' && (FAILURE_CODES as readonly string[]).includes(value);
}

export function failureInfo(code: unknown): FailureInfo {
  return isFailureCode(code) ? FAILURE_INFO[code] : FAILURE_INFO.INTERNAL_ERROR;
}
