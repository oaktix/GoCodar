'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

interface GitHubFile {
  path: string;
  type: 'blob' | 'tree';
  sha: string;
}

const EXT_COLORS: Record<string, string> = {
  ts: 'text-blue-400',
  tsx: 'text-cyan-400',
  js: 'text-yellow-400',
  jsx: 'text-yellow-300',
  css: 'text-pink-400',
  json: 'text-orange-400',
  md: 'text-white/60',
  sql: 'text-emerald-400',
  default: 'text-white/50',
};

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
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const repo = user?.selectedRepo;
  const activeBranch = user?.selectedBranch || 'main';
  const token = user?.githubAccessToken;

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
          // If current activeBranch is not in list, auto-switch to first available or default
          if (list.length > 0 && !list.includes(activeBranch)) {
            selectRepo(repo, list[0]);
          }
        }
      })
      .catch(() => {});
  }, [repo, token]);

  // 2. Fetch full file tree with intelligent fallback (branch -> HEAD -> default_branch)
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
      // Step A: Try user selected branch
      let fileList = await tryFetchTree(activeBranch);

      // Step B: Try HEAD (resolves repository default branch on GitHub)
      if (!fileList) {
        fileList = await tryFetchTree('HEAD');
      }

      // Step C: Try fetching repo metadata default_branch
      if (!fileList) {
        const repoRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
        const repoData = await repoRes.json();
        if (repoData.default_branch && repoData.default_branch !== activeBranch) {
          fileList = await tryFetchTree(repoData.default_branch);
          if (fileList) {
            selectRepo(repo, repoData.default_branch);
          }
        }
      }

      // Step D: Fallback to common alternative (master/main)
      if (!fileList) {
        const altBranch = activeBranch === 'main' ? 'master' : 'main';
        fileList = await tryFetchTree(altBranch);
        if (fileList) {
          selectRepo(repo, altBranch);
        }
      }

      if (fileList && fileList.length > 0) {
        setFiles(fileList);
        if (!selectedFile || !fileList.includes(selectedFile)) {
          setSelectedFile(fileList[0]);
        }
      } else {
        setError('No files found or ref has no commits yet. Push a commit to your repository to start.');
      }
    } catch {
      setError('Failed to connect to GitHub API.');
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    fetchFileTree();
  }, [repo, activeBranch, token]);

  // 3. Fetch file content with fallback ref handling
  useEffect(() => {
    if (!selectedFile || !repo) return;
    setLoadingContent(true);
    setFileContent('');
    setFileSha(null);

    const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const loadContent = async () => {
      const urlsToTry = [
        `https://api.github.com/repos/${repo}/contents/${selectedFile}?ref=${activeBranch}`,
        `https://api.github.com/repos/${repo}/contents/${selectedFile}?ref=HEAD`,
        `https://api.github.com/repos/${repo}/contents/${selectedFile}`,
      ];

      for (const url of urlsToTry) {
        try {
          const res = await fetch(url, { headers });
          const data = await res.json();

          if (res.ok && data.content) {
            setFileSha(data.sha);
            // Robust Base64 UTF-8 decoding
            try {
              const cleanB64 = data.content.replace(/\s/g, '');
              const binaryStr = atob(cleanB64);
              const bytes = Uint8Array.from(binaryStr, (c) => c.charCodeAt(0));
              const decoded = new TextDecoder('utf-8').decode(bytes);
              setFileContent(decoded);
            } catch {
              setFileContent(atob(data.content.replace(/\s/g, '')));
            }
            return;
          }
        } catch {}
      }

      setFileContent('// File content unavailable or ref contains no commit.');
    };

    loadContent().finally(() => setLoadingContent(false));
  }, [selectedFile, repo, activeBranch, token]);

  // 4. Live commit directly to GitHub
  const handleSaveToGitHub = async () => {
    if (!selectedFile || !repo) return;
    if (!token) {
      setSaveMsg('❌ GitHub token required to commit changes');
      return;
    }

    setIsSaving(true);
    setSaveMsg(null);

    try {
      // UTF-8 to Base64 safely
      const encoder = new TextEncoder();
      const data = encoder.encode(fileContent);
      let binaryStr = '';
      for (let i = 0; i < data.length; i++) {
        binaryStr += String.fromCharCode(data[i]);
      }
      const encodedContent = btoa(binaryStr);

      const res = await fetch(`https://api.github.com/repos/${repo}/contents/${selectedFile}`, {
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

      const resData = await res.json();
      if (res.ok) {
        if (resData.content?.sha) setFileSha(resData.content.sha);
        setSaveMsg('✓ Committed live to GitHub!');
        setTimeout(() => setSaveMsg(null), 3000);
      } else {
        setSaveMsg(`❌ ${resData.message || 'Commit failed'}`);
      }
    } catch (err: any) {
      setSaveMsg('❌ Error committing to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredFiles = files.filter((f) =>
    f.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ── Gate: no repo selected ──
  if (!repo) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-black text-white p-8 text-center gap-4">
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <svg className="w-10 h-10 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold text-white">No Repository Selected</p>
          <p className="text-xs text-white/50 mt-1">Select a GitHub repository from workspace settings to view and edit files live.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-black text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="px-3 pt-2 pb-0 bg-[#1c1c1e] border-b border-white/10">
        <div className="flex items-center justify-between mb-2 gap-2">
          <div className="flex items-center gap-1.5 text-xs text-white/50 truncate min-w-0 flex-1">
            <svg className="w-3.5 h-3.5 fill-current text-white/30 shrink-0" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span className="truncate font-mono font-semibold text-white/70">{repo}</span>
            
            {/* Branch Selector Dropdown */}
            {branches.length > 0 ? (
              <select
                value={activeBranch}
                onChange={(e) => selectRepo(repo, e.target.value)}
                className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-white/90 border border-white/10 font-mono focus:outline-none cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b} value={b} className="bg-[#1c1c1e] text-white">
                    {b}
                  </option>
                ))}
              </select>
            ) : (
              <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/10 text-[10px]">{activeBranch}</span>
            )}
          </div>
          
          <button
            onClick={fetchFileTree}
            className="text-white/40 hover:text-white transition p-1"
            title="Refresh files"
          >
            <svg className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin text-[#2997ff]' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>

        {/* Search bar */}
        <div className="relative mb-2">
          <svg className="w-3.5 h-3.5 text-white/30 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
          />
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* File tree panel */}
        <div className="w-44 shrink-0 border-r border-white/10 overflow-y-auto bg-[#111113]">
          {error ? (
            <div className="p-3 text-xs text-rose-400 space-y-2">
              <p>{error}</p>
              <button
                onClick={fetchFileTree}
                className="px-2 py-1 bg-white/10 rounded text-[10px] text-white hover:bg-white/20"
              >
                Retry
              </button>
            </div>
          ) : loadingFiles ? (
            <div className="p-4 text-xs text-white/40 text-center">Loading files...</div>
          ) : filteredFiles.length === 0 ? (
            <div className="p-3 text-xs text-white/30">No files found</div>
          ) : (
            <ul className="py-1">
              {filteredFiles.map((f) => (
                <li key={f}>
                  <button
                    onClick={() => setSelectedFile(f)}
                    className={`w-full text-left px-3 py-1.5 text-[11px] truncate flex items-center gap-1.5 transition ${
                      selectedFile === f
                        ? 'bg-[#2997ff]/10 text-[#2997ff] font-semibold'
                        : 'text-white/60 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <svg className={`w-3 h-3 shrink-0 ${fileColor(f)}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    <span className="truncate">{f.split('/').pop()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Code editor panel */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Path breadcrumb */}
          {selectedFile && (
            <div className="px-3 py-1.5 bg-[#1c1c1e] border-b border-white/10 text-[10px] text-white/40 font-mono truncate">
              {selectedFile}
            </div>
          )}

          <div className="flex-1 overflow-auto bg-[#0d0d0f]">
            {loadingContent ? (
              <div className="flex items-center justify-center h-full text-xs text-white/30 gap-2">
                <svg className="w-4 h-4 animate-spin text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Loading content from GitHub...
              </div>
            ) : (
              <textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                className="w-full h-full bg-transparent text-[#f5f5f7] font-mono text-xs focus:outline-none resize-none p-4 leading-relaxed"
                spellCheck={false}
              />
            )}
          </div>

          {/* Footer with direct GitHub Commit action */}
          <div className="px-3 py-2 bg-[#1c1c1e] border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-white/30 truncate max-w-[50%] font-mono">{selectedFile || '—'}</span>
            <div className="flex items-center gap-2">
              {saveMsg && <span className="text-xs font-medium">{saveMsg}</span>}
              <button
                onClick={handleSaveToGitHub}
                disabled={isSaving || !selectedFile || loadingContent}
                className="px-3 py-1.5 rounded-xl bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-40 text-white font-semibold transition flex items-center gap-1.5"
              >
                {isSaving ? (
                  <>
                    <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Committing...
                  </>
                ) : (
                  'Commit Live to GitHub'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
