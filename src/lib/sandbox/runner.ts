import { spawn } from 'child_process';
import path from 'path';

export interface ExecutionResult {
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
  error?: string;
}

export interface RunCommandOptions {
  /** Absolute path to the working directory. */
  cwd: string;
  /** Maximum time (ms) before the process is forcefully killed. Default: 120_000 (2 min). */
  timeoutMs?: number;
  /** Extra environment variables merged with process.env. */
  env?: Record<string, string>;
  /** Maximum bytes of stdout+stderr to capture. Default: 512 KB. */
  maxOutputBytes?: number;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_OUTPUT_BYTES = 512 * 1024;

/**
 * Executes an arbitrary shell command inside the given working directory and
 * returns a structured ExecutionResult. The process is run in a child shell
 * (cmd on Windows, /bin/sh elsewhere) so pipelines work as expected.
 *
 * Security contract:
 *  - The caller is responsible for ensuring `cmd` originates from trusted agent output.
 *  - `cwd` must always be confined to the workspace path (verified by the caller).
 */
export async function runCommand(cmd: string, options: RunCommandOptions): Promise<ExecutionResult> {
  const {
    cwd,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    env = {},
    maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES,
  } = options;

  // Resolve to absolute to prevent path-traversal
  const resolvedCwd = path.resolve(cwd);

  const startMs = Date.now();
  let stdoutChunks = '';
  let stderrChunks = '';
  let totalBytes = 0;
  let timedOut = false;

  const isWindows = process.platform === 'win32';
  const shell = isWindows ? 'cmd' : '/bin/sh';
  const shellFlag = isWindows ? '/c' : '-c';

  return new Promise<ExecutionResult>((resolve) => {
    let child: ReturnType<typeof spawn>;

    try {
      child = spawn(shell, [shellFlag, cmd], {
        cwd: resolvedCwd,
        env: { ...process.env, ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (spawnErr: any) {
      resolve({
        command: cmd,
        exitCode: -1,
        stdout: '',
        stderr: '',
        durationMs: Date.now() - startMs,
        timedOut: false,
        error: `Failed to spawn process: ${spawnErr.message}`,
      });
      return;
    }

    const killTimer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout?.on('data', (chunk: Buffer) => {
      const str = chunk.toString('utf8');
      totalBytes += str.length;
      if (totalBytes < maxOutputBytes) {
        stdoutChunks += str;
      } else if (!stdoutChunks.endsWith('\n[output truncated]\n')) {
        stdoutChunks += '\n[output truncated]\n';
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      const str = chunk.toString('utf8');
      totalBytes += str.length;
      if (totalBytes < maxOutputBytes) {
        stderrChunks += str;
      } else if (!stderrChunks.endsWith('\n[output truncated]\n')) {
        stderrChunks += '\n[output truncated]\n';
      }
    });

    child.on('close', (code) => {
      clearTimeout(killTimer);
      const durationMs = Date.now() - startMs;

      resolve({
        command: cmd,
        exitCode: timedOut ? -1 : (code ?? -1),
        stdout: stdoutChunks.trim(),
        stderr: stderrChunks.trim(),
        durationMs,
        timedOut,
        error: timedOut
          ? `Process timed out after ${timeoutMs}ms`
          : undefined,
      });
    });

    child.on('error', (err) => {
      clearTimeout(killTimer);
      resolve({
        command: cmd,
        exitCode: -1,
        stdout: stdoutChunks.trim(),
        stderr: stderrChunks.trim(),
        durationMs: Date.now() - startMs,
        timedOut: false,
        error: err.message,
      });
    });
  });
}
