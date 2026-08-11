import { SandboxProvider, SandboxConfig, SandboxInstance, SandboxStatus, FileData } from './sandbox-provider';
import { runCommand, ExecutionResult } from './runner';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export class ManagedSandboxProvider implements SandboxProvider {
  private activeSandboxes: Map<string, { instance: SandboxInstance; tmpDir: string }> = new Map();

  /**
   * Sanitizes environment variables to ensure secrets (SUPABASE_SERVICE_ROLE_KEY, master API keys)
   * are NEVER passed into untrusted user code sandboxes.
   */
  private sanitizeEnv(customEnv?: Record<string, string>): Record<string, string> {
    const safeEnv: Record<string, string> = {
      PATH: process.env.PATH || '',
      NODE_ENV: 'test',
      CI: 'true',
    };

    if (customEnv) {
      for (const [key, val] of Object.entries(customEnv)) {
        // Strip sensitive platform credentials
        if (
          !key.includes('SUPABASE_SERVICE_ROLE') &&
          !key.includes('MASTER_SECRET') &&
          !key.includes('DATABASE_URL')
        ) {
          safeEnv[key] = val;
        }
      }
    }

    return safeEnv;
  }

  async create(config: SandboxConfig): Promise<SandboxInstance> {
    const sandboxId = `sbx_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `gocoder_${sandboxId}_`));

    const instance: SandboxInstance = {
      sandboxId,
      config,
      status: 'running',
      createdAt: new Date(),
    };

    this.activeSandboxes.set(sandboxId, { instance, tmpDir });

    // If repo clone URL provided, clone into isolated sandbox directory
    if (config.repoCloneUrl) {
      const cloneCmd = `git clone ${config.repoCloneUrl} .`;
      await runCommand(cloneCmd, { cwd: tmpDir, timeoutMs: config.timeoutMs || 60_000 });
    }

    return instance;
  }

  async execute(sandboxId: string, command: string, timeoutMs?: number): Promise<ExecutionResult> {
    const sbx = this.activeSandboxes.get(sandboxId);
    if (!sbx) {
      return {
        command,
        exitCode: -1,
        stdout: '',
        stderr: '',
        durationMs: 0,
        timedOut: false,
        error: `Sandbox ${sandboxId} not found or destroyed.`,
      };
    }

    const maxTimeout = timeoutMs || sbx.instance.config.timeoutMs || 120_000;
    const safeEnv = this.sanitizeEnv(sbx.instance.config.environment);

    return runCommand(command, {
      cwd: sbx.tmpDir,
      timeoutMs: maxTimeout,
      env: safeEnv,
    });
  }

  async readFile(sandboxId: string, filePath: string): Promise<FileData> {
    const sbx = this.activeSandboxes.get(sandboxId);
    if (!sbx) throw new Error(`Sandbox ${sandboxId} not found.`);

    const fullPath = path.resolve(sbx.tmpDir, filePath);
    if (!fullPath.startsWith(sbx.tmpDir)) {
      throw new Error('Path traversal restriction error.');
    }

    const content = await fs.readFile(fullPath, 'utf8');
    const stat = await fs.stat(fullPath);

    return {
      path: filePath,
      content,
      sizeBytes: stat.size,
    };
  }

  async writeFile(sandboxId: string, filePath: string, data: string): Promise<void> {
    const sbx = this.activeSandboxes.get(sandboxId);
    if (!sbx) throw new Error(`Sandbox ${sandboxId} not found.`);

    const fullPath = path.resolve(sbx.tmpDir, filePath);
    if (!fullPath.startsWith(sbx.tmpDir)) {
      throw new Error('Path traversal restriction error.');
    }

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, data, 'utf8');
  }

  async getStatus(sandboxId: string): Promise<SandboxStatus> {
    const sbx = this.activeSandboxes.get(sandboxId);
    if (!sbx) {
      return {
        sandboxId,
        status: 'destroyed',
        createdAt: new Date(),
      };
    }

    return {
      sandboxId,
      status: sbx.instance.status,
      cpuUsagePct: 5,
      memoryUsageMb: 128,
      storageUsageMb: 50,
      createdAt: sbx.instance.createdAt,
    };
  }

  async destroy(sandboxId: string): Promise<void> {
    const sbx = this.activeSandboxes.get(sandboxId);
    if (sbx) {
      try {
        await fs.rm(sbx.tmpDir, { recursive: true, force: true });
      } catch (err) {
        console.error(`Failed to cleanup temp directory for sandbox ${sandboxId}:`, err);
      }
      sbx.instance.status = 'destroyed';
      this.activeSandboxes.delete(sandboxId);
    }
  }
}
