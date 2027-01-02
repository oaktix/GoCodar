'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { lineDiff } from '@/lib/diff/line-diff';
import { FileListSkeleton, DiffSkeleton } from '@/components/ui/SkeletonLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';

interface GitHubFile {
  path: string;
  type: 'blob' | 'tree';
  sha: string;
}

const EXT_COLORS: Record<string, string> = {
  ts: 'text-action',
  tsx: 'text-action',
  js: 'text-ink-soft',
  jsx: 'text-ink-soft',
  css: 'text-ink-soft',
  json: 'text-ink-soft',
  md: 'text-ink-muted',
  sql: 'text-ink-soft',
  default: 'text-ink-muted',
};

const PRIMARY_BUTTON =
  'inline-flex items-center gap-1.5 rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal';

function fileColor(name: string) {
  const ext = name.split('.').pop() || '';
  return EXT_COLORS[ext] || EXT_COLORS.default;
}

export function MobileEditor() {
  const { user, selectRepo } = useAuth();
  const [files, setFiles] = useState<string[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [fileSha, setFileSha] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The file as it is on GitHub. Edits are compared against this before anything is committed. */
  const [original, setOriginal] = useState('');
  const [showReview, setShowReview] = useState(false);

  const repo = user?.selectedRepo;
  const activeBranch = user?.selectedBranch || 'main';
  const token = user?.githubAccessToken;
  const dirty = selectedFile !== null && fileContent !== original;
  const review = useMemo(
    () => (showReview && dirty ? lineDiff(original, fileContent) : null),
    [showReview, dirty, original, fileContent]
  );

  /** GitHub paths keep their slashes, but each segment must be encoded (spaces, #, ?). */
  const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

  // 1. Fetch available branches for the repository
  useEffect(() => {
    if (!repo) return;
    const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch(`https://api.github.com/repos/${repo}/branches`, { headers })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const list = data.map((b: any) => b.name);
          setBranches(list);
          if (list.length > 0 && !list.includes(activeBranch)) {
            selectRepo(repo, list[0]);
          }
        }
      })
      .catch(() => {});
  }, [repo, token]);

  // 2. Fetch full file tree with fallback
  const fetchFileTree = async () => {
    if (!repo) return;
    setLoadingFiles(true);
    setError(null);

    const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const tryFetchTree = async (refName: string): Promise<string[] | null> => {
      try {
        const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${refName}?recursive=1`, { headers });
        const data = await res.json();
        if (res.ok && data.tree && Array.isArray(data.tree)) {
          return data.tree
            .filter((f: GitHubFile) => f.type === 'blob')
            .map((f: GitHubFile) => f.path);
        }
      } catch {}
      return null;
    };

    try {
      let fileList = await tryFetchTree(activeBranch);

      if (!fileList) {
        fileList = await tryFetchTree('HEAD');
      }

      if (!fileList) {
        const repoRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
        const repoData = await repoRes.json();
        if (repoData.default_branch) {
          fileList = await tryFetchTree(repoData.default_branch);
        }
      }

      if (fileList && fileList.length > 0) {
        setFiles(fileList);
        if (!selectedFile || !fileList.includes(selectedFile)) {
          setSelectedFile(fileList[0]);
        }
      } else {
        setError('Repository empty or tree unavailable for this branch.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch repository files.');
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    fetchFileTree();
  }, [repo, activeBranch]);

  // 3. Fetch file content when selected
  useEffect(() => {
    if (!repo || !selectedFile) return;

    const fetchContent = async () => {
      setLoadingContent(true);
      setError(null);

      const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      try {
        const res = await fetch(
          `https://api.github.com/repos/${repo}/contents/${encodePath(selectedFile)}?ref=${encodeURIComponent(activeBranch)}`,
          { headers }
        );
        const data = await res.json();
        if (res.ok && data.content) {
          const raw = atob(data.content.replace(/\s/g, ''));
          const bytes = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) {
            bytes[i] = raw.charCodeAt(i);
          }
          const decoded = new TextDecoder('utf-8').decode(bytes);
          setFileContent(decoded);
          setOriginal(decoded);
          setFileSha(data.sha);
          setShowReview(false);
          setSaveMsg(null);
        } else if (res.status === 401 || (res.status === 404 && !token)) {
          setError('GitHub session not available. Reconnect GitHub to open this file.');
        } else {
          setError(data.message || `Could not load this file (GitHub ${res.status}).`);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to fetch file content.');
      } finally {
        setLoadingContent(false);
      }
    };

    fetchContent();
  }, [selectedFile, repo, activeBranch]);

  // 4. Save file back to GitHub
  const handleSaveToGitHub = async () => {
    if (!repo || !selectedFile || !token) {
      setSaveMsg({ kind: 'error', text: 'GitHub session not available. Reconnect GitHub to commit.' });
      return;
    }
    if (!dirty) {
      setSaveMsg({ kind: 'error', text: 'No changes to commit.' });
      return;
    }

    setIsSaving(true);
    setSaveMsg(null);

    try {
      const data = new TextEncoder().encode(fileContent);
      let binaryStr = '';
      for (let i = 0; i < data.length; i++) {
        binaryStr += String.fromCharCode(data[i]);
      }
      const encodedContent = btoa(binaryStr);

      const res = await fetch(`https://api.github.com/repos/${repo}/contents/${encodePath(selectedFile)}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `update ${selectedFile} via GoCodar IDE`,
          content: encodedContent,
          sha: fileSha || undefined,
          branch: activeBranch,
        }),
      });

      const resData = await res.json().catch(() => ({}));
      if (res.ok) {
        if (resData.content?.sha) setFileSha(resData.content.sha);
        setOriginal(fileContent);
        setShowReview(false);
        setSaveMsg({ kind: 'ok', text: `Committed to ${activeBranch}.` });
        setTimeout(() => setSaveMsg(null), 4000);
      } else if (res.status === 409) {
        setSaveMsg({ kind: 'error', text: 'The file changed on GitHub since you opened it. Reload the file, then apply your edit again.' });
      } else {
        setSaveMsg({ kind: 'error', text: `Commit failed (GitHub ${res.status}). ${resData.message || ''}`.trim() });
      }
    } catch {
      setSaveMsg({ kind: 'error', text: 'Could not reach GitHub. Check your connection and try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredFiles = files.filter((f) =>
    f.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Gate: no repository selected
  if (!repo) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-canvas text-ink p-8">
        <EmptyState
          eyebrow="Repository required"
          title="No repository selected"
          description="Connect and select a GitHub repository from workspace settings to browse files, review code, and commit edits live."
          actionLabel="Select repository"
          onAction={() => {
            window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'settings' } }));
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-canvas text-ink font-sans overflow-hidden">
      {/* Header bar */}
      <div className="px-4 py-3 bg-card border-b border-hairline">
        <div className="flex items-center justify-between mb-2 gap-2">
          <div className="flex items-center gap-2 text-xs truncate min-w-0 flex-1">
            <svg className="w-4 h-4 fill-current text-ink-muted shrink-0" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span className="truncate font-mono font-semibold text-ink text-xs">{repo}</span>

            {/* Branch selector dropdown */}
            {branches.length > 0 ? (
              <select
                value={activeBranch}
                onChange={(e) => selectRepo(repo, e.target.value)}
                className="px-2.5 py-0.5 rounded-full bg-parchment text-xs text-ink-soft border border-hairline font-mono focus:outline-none cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b} value={b} className="bg-card text-ink">
                    {b}
                  </option>
                ))}
              </select>
            ) : (
              <span className="shrink-0 rounded-full bg-parchment border border-hairline text-xs px-2.5 py-0.5 text-ink-soft font-mono">
                {activeBranch}
              </span>
            )}
          </div>

          <button
            onClick={fetchFileTree}
            className="text-ink-muted hover:text-ink transition p-1 rounded-full"
            title="Refresh files"
          >
            <svg className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin text-action' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>

        {/* Filter input */}
        <div className="relative">
          <svg className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            className="w-full pl-8 pr-3 py-1.5 rounded-full bg-canvas border border-hairline text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-action transition"
          />
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* File tree navigation */}
        <div data-lenis-prevent className="w-48 sm:w-56 shrink-0 border-r border-hairline overflow-y-auto bg-card">
          {error ? (
            <div className="p-3">
              <ErrorState
                title="Tree error"
                message={error}
                onRetry={fetchFileTree}
              />
            </div>
          ) : loadingFiles ? (
            <FileListSkeleton />
          ) : filteredFiles.length === 0 ? (
            <div className="p-4 text-xs text-ink-muted text-center">
              No files match
            </div>
          ) : (
            <ul className="py-1">
              {filteredFiles.map((f) => (
                <li key={f}>
                  <button
                    onClick={() => setSelectedFile(f)}
                    className={`w-full text-left px-3 py-1.5 text-xs font-mono truncate flex items-center gap-1.5 transition ${
                      selectedFile === f
                        ? 'bg-action/10 text-action font-semibold border-l-2 border-action'
                        : 'text-ink-muted hover:bg-parchment hover:text-ink'
                    }`}
                  >
                    <svg className={`w-3.5 h-3.5 shrink-0 ${fileColor(f)}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    <span className="truncate">{f.split('/').pop()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Code editor pane */}
        <div className="flex flex-col flex-1 overflow-hidden bg-canvas">
          {selectedFile && (
            <div className="px-3.5 py-1.5 bg-card border-b border-hairline text-xs text-ink-muted font-mono truncate flex items-center justify-between">
              <span className="truncate">{selectedFile}</span>
              <span className="rounded-full bg-parchment text-ink-soft text-xs px-2.5 py-0.5 font-sans shrink-0">Buffer active</span>
            </div>
          )}

          <div data-lenis-prevent className="flex-1 overflow-auto bg-canvas">
            {loadingContent ? (
              <DiffSkeleton />
            ) : showReview && review ? (
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-soft">
                    <span className="text-success font-semibold">+{review.additions}</span>{' '}
                    <span className="text-danger font-semibold">-{review.deletions}</span> against {activeBranch} on GitHub
                  </span>
                  <button type="button" onClick={() => setShowReview(false)} className="rounded-full border border-hairline px-3 py-1 text-ink-soft hover:text-ink">
                    Back to editor
                  </button>
                </div>
                {review.tooLarge ? (
                  <p className="text-xs text-ink-muted">This change is too large to preview line by line. Commit it, then review it in Source control.</p>
                ) : review.additions + review.deletions === 0 ? (
                  <p className="text-xs text-ink-muted">No line changes. Only whitespace or line endings may differ.</p>
                ) : (
                  <pre className="rounded-lg border border-hairline bg-card overflow-x-auto text-xs font-mono leading-relaxed">
                    {review.lines.map((line, idx) => (
                      <div
                        key={idx}
                        className={`px-3 whitespace-pre ${
                          line.type === 'add' ? 'bg-success/10 text-success' : line.type === 'del' ? 'bg-danger/10 text-danger' : 'text-ink-soft'
                        }`}
                      >
                        {line.type === 'add' ? '+ ' : line.type === 'del' ? '- ' : '  '}
                        {line.text}
                      </div>
                    ))}
                  </pre>
                )}
              </div>
            ) : (
              <textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                className="w-full h-full bg-transparent text-ink font-mono text-xs focus:outline-none resize-none p-4 leading-relaxed"
                spellCheck={false}
                aria-label={selectedFile ? `Edit ${selectedFile}` : 'File editor'}
              />
            )}
          </div>

          {/* Footer action bar */}
          <div className="px-3.5 py-2.5 bg-card border-t border-hairline flex items-center justify-between text-xs">
            <span className="text-ink-muted truncate max-w-[50%] font-mono text-xs">
              {selectedFile || 'No file selected'}
            </span>
            <div className="flex items-center gap-2">
              {saveMsg && (
                <span role="status" className={`text-xs ${saveMsg.kind === 'ok' ? 'text-success' : 'text-danger'}`}>{saveMsg.text}</span>
              )}
              {dirty && !loadingContent && (
                <span className="text-xs text-action font-semibold">Unsaved changes</span>
              )}
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                disabled={!dirty || loadingContent}
                className="rounded-full border border-action text-action px-3 py-1.5 text-xs transition disabled:opacity-30"
              >
                {showReview ? 'Hide diff' : 'Review changes'}
              </button>
              <button
                onClick={handleSaveToGitHub}
                disabled={isSaving || !selectedFile || loadingContent || !dirty}
                className={`${PRIMARY_BUTTON} text-xs transition disabled:opacity-30`}
              >
                {isSaving ? (
                  <>
                    <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Committing...
                  </>
                ) : (
                  'Commit to GitHub'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
