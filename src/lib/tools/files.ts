import fs from 'fs';
import path from 'path';
import { resolveInside } from '../security/paths';

export interface FileToolResult {
  success: boolean;
  content?: string;
  files?: string[];
  error?: string;
}

function inside(workspacePath: string, relativePath: string): string | null {
  return resolveInside(workspacePath, relativePath);
}

export function readFile(workspacePath: string, relativePath: string): FileToolResult {
  try {
    const fullPath = inside(workspacePath, relativePath);
    if (!fullPath) return { success: false, error: 'Access denied: path outside workspace' };
    if (!fs.existsSync(fullPath)) return { success: false, error: `File not found: ${relativePath}` };
    return { success: true, content: fs.readFileSync(fullPath, 'utf8') };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Read failed' };
  }
}

export function writeFile(workspacePath: string, relativePath: string, content: string): FileToolResult {
  try {
    const fullPath = inside(workspacePath, relativePath);
    if (!fullPath) return { success: false, error: 'Access denied: path outside workspace' };
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Write failed' };
  }
}

export function listFiles(workspacePath: string, subDir = ''): FileToolResult {
  try {
    const targetPath = inside(workspacePath, subDir || '.');
    if (!targetPath) return { success: false, error: 'Access denied: path outside workspace' };
    const entries = fs.readdirSync(targetPath, { withFileTypes: true });
    const files = entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
    return { success: true, files };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'List failed' };
  }
}
