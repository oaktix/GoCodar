import path from 'path';
import os from 'os';

/**
 * Path containment. Every file path that comes from a model, a request body, or a repo
 * must resolve inside a known root. Absolute paths, drive letters, and ".." escapes are rejected.
 */

/** Local scratch root for agent file fallbacks. Never the app's own directory. */
export function localWorkspaceRoot(): string {
  return path.resolve(process.env.WORKSPACES_BASE_PATH || path.join(os.tmpdir(), 'gocodar-workspaces'));
}

/** Resolve `relative` under `root`, or return null when it would escape. Path-separator aware. */
export function resolveInside(root: string, relative: string): string | null {
  if (typeof relative !== 'string' || relative.length === 0 || relative.length > 1024) return null;
  if (relative.includes('\0') || path.isAbsolute(relative) || /^[a-zA-Z]:/.test(relative)) return null;
  const base = path.resolve(root);
  const full = path.resolve(base, relative);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

/** Local path under the workspace root, or throws. Use for agent file fallbacks. */
export function safeLocalPath(relative: string): string {
  const full = resolveInside(localWorkspaceRoot(), relative);
  if (!full) throw new Error('Path is outside the allowed workspace.');
  return full;
}
