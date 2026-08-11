import fs from 'fs';
import path from 'path';

export interface FileToolResult {
  success: boolean;
  content?: string;
  files?: string[];
  error?: string;
}

export function readFile(workspacePath: string, relativePath: string): FileToolResult {
  try {
    const fullPath = path.join(workspacePath, relativePath);
    if (!fullPath.startsWith(workspacePath)) {
      return { success: false, error: 'Access denied: path outside workspace' };
    }
    if (!fs.existsSync(fullPath)) {
      return { success: false, error: `File not found: ${relativePath}` };
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    return { success: true, content };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export function writeFile(workspacePath: string, relativePath: string, content: string): FileToolResult {
  try {
    const fullPath = path.join(workspacePath, relativePath);
    if (!fullPath.startsWith(workspacePath)) {
      return { success: false, error: 'Access denied: path outside workspace' };
    }
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export function listFiles(workspacePath: string, subDir = ''): FileToolResult {
  try {
    const targetPath = path.join(workspacePath, subDir);
    if (!targetPath.startsWith(workspacePath)) {
      return { success: false, error: 'Access denied: path outside workspace' };
    }
    const entries = fs.readdirSync(targetPath, { withFileTypes: true });
    const files = entries.map(e => e.isDirectory() ? `${e.name}/` : e.name);
    return { success: true, files };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
