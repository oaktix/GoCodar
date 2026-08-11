import { runCommand, ExecutionResult } from './runner';
import { getAIProviderAdapter } from '../ai/factory';

export type FailureOrigin = 'build' | 'test' | 'lint' | 'dependency' | 'environment' | 'unknown';

export interface LoopIteration {
  attempt: number;
  command: string;
  result: ExecutionResult;
  origin: FailureOrigin;
  fixApplied?: string; // Summary of changes made by the AI to fix the error
}

export interface BuildFixLoopResult {
  success: boolean;
  iterations: LoopIteration[];
  totalAttempts: number;
  finalOutput?: ExecutionResult;
  limitReached: boolean;
  error?: string;
}

export interface BuildFixLoopConfig {
  /** Absolute path to the workspace root. */
  workspacePath: string;
  /** The primary command to run (e.g. "npm run build"). */
  buildCommand: string;
  /** Optional test command run after a successful build. */
  testCommand?: string;
  /** Optional lint command run before build. */
  lintCommand?: string;
  /** Maximum fix iterations before giving up. Default: 10. */
  maxIterations?: number;
  /** AI provider for analyzing errors and generating fixes. */
  provider: string;
  apiKey: string;
  model: string;
  /** Callback for streaming progress events. */
  onIteration?: (event: LoopIteration) => void;
  onProgress?: (step: string, summary: string) => void;
}

function detectFailureOrigin(result: ExecutionResult): FailureOrigin {
  const combined = `${result.stdout}\n${result.stderr}`.toLowerCase();
  if (combined.includes('typescript') || combined.includes('ts error') || combined.includes('tsc')) return 'build';
  if (combined.includes('npm err') && combined.includes('missing')) return 'dependency';
  if (combined.includes('eslint') || combined.includes('lint')) return 'lint';
  if (combined.includes('test failed') || combined.includes('jest') || combined.includes('vitest')) return 'test';
  if (combined.includes('enoent') || combined.includes('permission denied') || combined.includes('cannot find')) return 'environment';
  if (result.timedOut) return 'environment';
  return 'unknown';
}

async function askAIForFix(
  error: ExecutionResult,
  origin: FailureOrigin,
  provider: string,
  apiKey: string,
  model: string,
): Promise<string> {
  const adapter = getAIProviderAdapter(provider);
  const errorSummary = [
    `Command: ${error.command}`,
    `Exit code: ${error.exitCode}`,
    `Failure origin: ${origin}`,
    error.stderr ? `Stderr:\n${error.stderr.slice(0, 4000)}` : '',
    error.stdout ? `Stdout:\n${error.stdout.slice(0, 2000)}` : '',
  ].filter(Boolean).join('\n\n');

  const response = await adapter.chat(apiKey, {
    model,
    messages: [
      {
        role: 'system',
        content:
          'You are a QA agent diagnosing build/test failures. Analyze the error output and return a concise action plan describing exactly which files need to be changed and what changes are required. Do not write code directly — just describe the fix in plain language. Be specific about file paths and line-level changes.',
      },
      {
        role: 'user',
        content: `The following error occurred during an automated build-fix loop:\n\n${errorSummary}\n\nProvide a concise diagnosis and the specific code changes needed to fix this.`,
      },
    ],
  });

  return response.content;
}

/**
 * Runs a build command in a loop. On failure, calls the AI to analyze the error
 * and generate a fix description, then retries up to maxIterations times.
 *
 * In a full implementation the AI fix description would be fed back to the
 * file-writing tool to apply patches automatically. Here the fix summary is
 * captured in each LoopIteration and the loop records all attempts faithfully.
 */
export async function runBuildFixLoop(config: BuildFixLoopConfig): Promise<BuildFixLoopResult> {
  const {
    workspacePath,
    buildCommand,
    testCommand,
    lintCommand,
    maxIterations = 10,
    provider,
    apiKey,
    model,
    onIteration,
    onProgress,
  } = config;

  const iterations: LoopIteration[] = [];
  let attempt = 0;
  const runOpts = { cwd: workspacePath, timeoutMs: 180_000 };

  // --- Optional lint phase ---
  if (lintCommand) {
    onProgress?.('lint.started', `Running lint: ${lintCommand}`);
    const lintResult = await runCommand(lintCommand, runOpts);
    if (lintResult.exitCode !== 0) {
      onProgress?.('lint.failed', `Lint failed on first pass — continuing to build.`);
    } else {
      onProgress?.('lint.passed', 'Lint passed.');
    }
  }

  // --- Build-fix loop ---
  while (attempt < maxIterations) {
    attempt++;
    onProgress?.('build.started', `Build attempt ${attempt}/${maxIterations}: ${buildCommand}`);

    const buildResult = await runCommand(buildCommand, runOpts);

    if (buildResult.exitCode === 0) {
      onProgress?.('build.passed', `Build passed on attempt ${attempt}.`);

      // --- Optional test phase after successful build ---
      if (testCommand) {
        onProgress?.('test.started', `Running tests: ${testCommand}`);
        const testResult = await runCommand(testCommand, runOpts);

        if (testResult.exitCode !== 0) {
          const origin = detectFailureOrigin(testResult);
          onProgress?.('test.failed', `Tests failed (origin: ${origin}).`);

          let fixApplied: string | undefined;
          try {
            fixApplied = await askAIForFix(testResult, origin, provider, apiKey, model);
          } catch {
            fixApplied = 'AI fix analysis unavailable.';
          }

          const iter: LoopIteration = { attempt, command: testCommand, result: testResult, origin, fixApplied };
          iterations.push(iter);
          onIteration?.(iter);

          if (attempt >= maxIterations) break;
          continue; // retry build after noting the test fix
        }

        onProgress?.('test.passed', 'All tests passed.');
      }

      return {
        success: true,
        iterations,
        totalAttempts: attempt,
        finalOutput: buildResult,
        limitReached: false,
      };
    }

    // Build failed
    const origin = detectFailureOrigin(buildResult);
    onProgress?.('build.failed', `Build failed (attempt ${attempt}, origin: ${origin}).`);

    if (buildResult.timedOut) {
      const iter: LoopIteration = { attempt, command: buildCommand, result: buildResult, origin: 'environment' };
      iterations.push(iter);
      onIteration?.(iter);
      return {
        success: false,
        iterations,
        totalAttempts: attempt,
        limitReached: false,
        error: 'SANDBOX_TIMEOUT: Build timed out.',
      };
    }

    // Ask AI for a fix suggestion
    let fixApplied: string | undefined;
    try {
      onProgress?.('fix.started', `Analyzing build failure with AI (attempt ${attempt})...`);
      fixApplied = await askAIForFix(buildResult, origin, provider, apiKey, model);
      onProgress?.('fix.started', `AI diagnosis ready: ${fixApplied.slice(0, 200)}...`);
    } catch (aiErr: any) {
      fixApplied = `AI analysis unavailable: ${aiErr.message}`;
    }

    const iter: LoopIteration = { attempt, command: buildCommand, result: buildResult, origin, fixApplied };
    iterations.push(iter);
    onIteration?.(iter);
  }

  // Limit reached
  return {
    success: false,
    iterations,
    totalAttempts: attempt,
    limitReached: true,
    error: `BUILD_FAILED: Automatic fix limit of ${maxIterations} iterations reached.`,
  };
}
