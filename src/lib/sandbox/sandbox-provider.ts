import { ExecutionResult } from './runner';

export interface SandboxConfig {
  workspaceId: string;
  repoCloneUrl?: string;
  branch?: string;
  timeoutMs?: number;
  cpuLimit?: number;
  memoryMb?: number;
  storageMb?: number;
  environment?: Record<string, string>;
}

export interface SandboxStatus {
  sandboxId: string;
  status: 'initializing' | 'running' | 'completed' | 'failed' | 'destroyed';
  cpuUsagePct?: number;
  memoryUsageMb?: number;
  storageUsageMb?: number;
  createdAt: Date;
}

export interface FileData {
  path: string;
  content: string;
  encoding?: string;
  sizeBytes: number;
}

export interface SandboxInstance {
  sandboxId: string;
  config: SandboxConfig;
  status: SandboxStatus['status'];
  createdAt: Date;
}

export interface SandboxProvider {
  create(config: SandboxConfig): Promise<SandboxInstance>;
  execute(sandboxId: string, command: string, timeoutMs?: number): Promise<ExecutionResult>;
  readFile(sandboxId: string, path: string): Promise<FileData>;
  writeFile(sandboxId: string, path: string, data: string): Promise<void>;
  getStatus(sandboxId: string): Promise<SandboxStatus>;
  destroy(sandboxId: string): Promise<void>;
}
