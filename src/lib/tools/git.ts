import { runCommand } from '../sandbox/runner';
import path from 'path';

export interface GitStatusResult {
  branch: string;
  modified: string[];
  untracked: string[];
  staged: string[];
  isClean: boolean;
  error?: string;
}

export interface GitDiffResult {
  diff: string;
  error?: string;
}

export interface GitOperationResult {
  success: boolean;
  output: string;
  error?: string;
}

// ─── Workspace Path Guard ────────────────────────────────────────────────────

function safeCwd(workspacePath: string): string {
  return path.resolve(workspacePath);
}

// ─── git status ──────────────────────────────────────────────────────────────

export async function gitStatus(workspacePath: string): Promise<GitStatusResult> {
  const cwd = safeCwd(workspacePath);

  const branchResult = await runCommand('git rev-parse --abbrev-ref HEAD', { cwd });
  const branch = branchResult.exitCode === 0 ? branchResult.stdout.trim() : 'unknown';

  const statusResult = await runCommand('git status --porcelain', { cwd });
  if (statusResult.exitCode !== 0) {
    return { branch, modified: [], untracked: [], staged: [], isClean: false, error: statusResult.stderr };
  }

  const lines = statusResult.stdout.split('\n').filter(Boolean);
  const modified: string[] = [];
  const untracked: string[] = [];
  const staged: string[] = [];

  for (const line of lines) {
    const xy = line.slice(0, 2);
    const file = line.slice(3).trim();
    if (xy[0] !== ' ' && xy[0] !== '?') staged.push(file);
    if (xy[1] === 'M' || xy[1] === 'D') modified.push(file);
    if (xy === '??') untracked.push(file);
  }

  return {
    branch,
    modified,
    untracked,
    staged,
    isClean: lines.length === 0,
  };
}

// ─── create branch ───────────────────────────────────────────────────────────

export async function createBranch(workspacePath: string, branchName: string): Promise<GitOperationResult> {
  const cwd = safeCwd(workspacePath);
  // Sanitise: only allow alphanumeric, dash, slash, underscore
  const safeName = branchName.replace(/[^a-zA-Z0-9\-_/]/g, '-');
  const result = await runCommand(`git checkout -b ${safeName}`, { cwd });
  return {
    success: result.exitCode === 0,
    output: result.stdout || result.stderr,
    error: result.exitCode !== 0 ? result.stderr : undefined,
  };
}

// ─── stage all & commit ──────────────────────────────────────────────────────

export async function commit(
  workspacePath: string,
  message: string,
  stageAll = true,
): Promise<GitOperationResult> {
  const cwd = safeCwd(workspacePath);

  if (stageAll) {
    const addResult = await runCommand('git add -A', { cwd });
    if (addResult.exitCode !== 0) {
      return { success: false, output: addResult.stderr, error: 'git add failed' };
    }
  }

  // Sanitise commit message — strip any potential injection characters
  const safeMessage = message.replace(/"/g, "'").replace(/`/g, "'").slice(0, 500);
  const result = await runCommand(`git commit -m "${safeMessage}"`, { cwd });

  return {
    success: result.exitCode === 0,
    output: result.stdout || result.stderr,
    error: result.exitCode !== 0 ? result.stderr : undefined,
  };
}

// ─── push ────────────────────────────────────────────────────────────────────

/**
 * Pushes the current branch to the remote.
 * NOTE: This is marked approval_required per PRD § 30.
 * The caller must confirm user approval before invoking.
 */
export async function push(
  workspacePath: string,
  remote = 'origin',
): Promise<GitOperationResult> {
  const cwd = safeCwd(workspacePath);
  // Names go into a shell command: allow only safe git ref characters.
  const SAFE_REF = /^[A-Za-z0-9._\/-]{1,120}$/;
  if (!SAFE_REF.test(remote) || remote.includes('..')) {
    return { success: false, output: '', error: 'Invalid remote name.' };
  }
  const branchResult = await runCommand('git rev-parse --abbrev-ref HEAD', { cwd });
  const branch = branchResult.stdout.trim();
  if (!SAFE_REF.test(branch) || branch.includes('..')) {
    return { success: false, output: '', error: 'Invalid branch name.' };
  }
  const result = await runCommand(`git push ${remote} ${branch} --set-upstream`, { cwd });
  return {
    success: result.exitCode === 0,
    output: result.stdout || result.stderr,
    error: result.exitCode !== 0 ? result.stderr : undefined,
  };
}

// ─── get diff ────────────────────────────────────────────────────────────────

export async function getDiff(workspacePath: string, staged = false): Promise<GitDiffResult> {
  const cwd = safeCwd(workspacePath);
  const flag = staged ? '--cached' : '';
  const result = await runCommand(`git diff ${flag}`, { cwd });
  if (result.exitCode !== 0) {
    return { diff: '', error: result.stderr };
  }
  return { diff: result.stdout };
}

// ─── get log ────────────────────────────────────────────────────────────────

export async function getLog(
  workspacePath: string,
  maxCount = 20,
): Promise<{ commits: Array<{ hash: string; message: string; author: string; date: string }>; error?: string }> {
  const cwd = safeCwd(workspacePath);
  const fmt = '--format=%H|%s|%an|%ai';
  const result = await runCommand(`git log -n ${maxCount} ${fmt}`, { cwd });
  if (result.exitCode !== 0) {
    return { commits: [], error: result.stderr };
  }
  const commits = result.stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash, message, author, date] = line.split('|');
      return { hash, message, author, date };
    });
  return { commits };
}

// ─── revert ─────────────────────────────────────────────────────────────────

export async function revert(workspacePath: string, commitHash: string): Promise<GitOperationResult> {
  const cwd = safeCwd(workspacePath);
  // Only allow full 40-char or short 7-char hex hashes
  if (!/^[0-9a-f]{7,40}$/.test(commitHash)) {
    return { success: false, output: '', error: 'Invalid commit hash.' };
  }
  const result = await runCommand(`git revert --no-edit ${commitHash}`, { cwd });
  return {
    success: result.exitCode === 0,
    output: result.stdout || result.stderr,
    error: result.exitCode !== 0 ? result.stderr : undefined,
  };
}
