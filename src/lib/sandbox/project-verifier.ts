import os from 'os';
import path from 'path';
import { promises as fsp } from 'fs';
import { runCommand } from './runner';

export interface VerificationResult {
  attempted: boolean;
  ok: boolean;
  stage: 'clone' | 'install' | 'build' | 'skipped';
  command?: string;
  exitCode?: number;
  output?: string;
}

export function sanitize(text: string, secret?: string): string {
  if (!secret) return text;
  return text.split(secret).join('***');
}

export function tail(text: string, max = 4000): string {
  return text.length <= max ? text : `...${text.slice(-max)}`;
}

export function vrStageLabel(stage: VerificationResult['stage']): string {
  switch (stage) {
    case 'clone': return 'the repository clone step';
    case 'install': return 'dependency installation';
    case 'skipped': return 'verification';
    default: return 'the project build';
  }
}

/**
 * Minimal execution gate: shallow-clone the agent branch into a disposable temp
 * dir, install deps, run the package.json build script. Runs are only "done"
 * when they actually compile. Used by both the inline fallback and the
 * background verification worker (/api/verification/tick).
 */
export async function verifyProjectBuild(repo: string, branch: string, token?: string): Promise<VerificationResult> {
  let tmpDir: string | null = null;
  try {
    tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'gocodar-verify-'));
    const cloneUrl = `https://x-access-token:${token}@github.com/${repo}.git`;

    const clone = await runCommand(
      process.platform === 'win32'
        ? `git clone --depth 1 --branch ${branch} "${cloneUrl}" .`
        : `git clone --depth 1 --branch ${branch} '${cloneUrl}' .`,
      { cwd: tmpDir, timeoutMs: 90_000 }
    );
    if (clone.exitCode !== 0) {
      return { attempted: true, ok: false, stage: 'clone', exitCode: clone.exitCode, output: tail(sanitize(clone.stderr || clone.stdout, token)) };
    }

    let pkg: { scripts?: Record<string, string> } = {};
    try {
      pkg = JSON.parse(await fsp.readFile(path.join(tmpDir, 'package.json'), 'utf-8'));
    } catch {
      return { attempted: true, ok: true, stage: 'skipped', output: 'No package.json found; nothing to build.' };
    }
    if (!pkg.scripts?.build) {
      return { attempted: true, ok: true, stage: 'skipped', output: 'No build script in package.json.' };
    }

    const hasLock = await fsp
      .access(path.join(tmpDir, 'package-lock.json'))
      .then(() => true)
      .catch(() => false);
    const installCmd = hasLock ? 'npm ci --no-audit --no-fund' : 'npm install --no-audit --no-fund';
    const install = await runCommand(installCmd, { cwd: tmpDir, timeoutMs: 240_000 });
    if (install.exitCode !== 0) {
      return {
        attempted: true,
        ok: false,
        stage: 'install',
        command: installCmd,
        exitCode: install.exitCode,
        output: tail(sanitize(`${install.stderr}\n${install.stdout}`, token)),
      };
    }

    const build = await runCommand('npm run build', { cwd: tmpDir, timeoutMs: 240_000 });
    return {
      attempted: true,
      ok: build.exitCode === 0,
      stage: 'build',
      command: 'npm run build',
      exitCode: build.exitCode,
      output: tail(sanitize(`${build.stderr}\n${build.stdout}`, token)),
    };
  } catch (err) {
    return { attempted: true, ok: false, stage: 'build', output: String((err as Error).message || err) };
  } finally {
    if (tmpDir) await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
