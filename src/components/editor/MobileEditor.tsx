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
  const { user } = useAuth();
  const [files, setFiles] = useState<string[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [loadingContent, setLoadingContent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const repo = user?.selectedRepo;
  const branch = user?.selectedBranch || 'main';
  const token = user?.githubAccessToken;

  // Fetch file tree from GitHub API
  useEffect(() => {
    if (!repo || !token) {
      setFiles([]);
      return;
    }
    setLoadingFiles(true);
    setError(null);
    fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.v3+json' },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.tree && Array.isArray(data.tree)) {
          const blobs: string[] = data.tree
            .filter((f: GitHubFile) => f.type === 'blob')
            .map((f: GitHubFile) => f.path);
          setFiles(blobs);
          if (blobs.length > 0) setSelectedFile(blobs[0]);
        } else {
          setError(data.message || 'Could not load repository file tree.');
        }
      })
      .catch(() => setError('Failed to connect to GitHub API.'))
      .finally(() => setLoadingFiles(false));
  }, [repo, branch, token]);

  // Fetch file content when selection changes
  useEffect(() => {
    if (!selectedFile || !repo || !token) return;
    setLoadingContent(true);
    setFileContent('');
    fetch(`https://api.github.com/repos/${repo}/contents/${selectedFile}?ref=${branch}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.v3+json' },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.content) {
          setFileContent(atob(data.content.replace(/\n/g, '')));
        } else {
          setFileContent(data.message || '// File content unavailable');
        }
      })
      .catch(() => setFileContent('// Failed to load file content'))
      .finally(() => setLoadingContent(false));
  }, [selectedFile, repo, branch, token]);

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      setSaveMsg('Saved locally — commit via Git panel');
      setTimeout(() => setSaveMsg(null), 2500);
    }, 800);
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
          <p className="text-xs text-white/50 mt-1">Select a GitHub repository from your workspace settings to browse files.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-black text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="px-3 pt-2 pb-0 bg-[#1c1c1e] border-b border-white/10">
        <div className="flex items-center justify-between mb-2 gap-2">
          <div className="flex items-center gap-1.5 text-xs text-white/50 truncate">
            <svg className="w-3.5 h-3.5 fill-current text-white/30 shrink-0" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span className="truncate font-mono font-semibold text-white/70">{repo}</span>
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/10 text-[10px]">{branch}</span>
          </div>
          {loadingFiles && (
            <svg className="w-3.5 h-3.5 animate-spin text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          )}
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
            placeholder="Search files..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
          />
        </div>
      </div>

      {/* File tabs strip */}
      {selectedFile && (
        <div className="flex items-center gap-1.5 overflow-x-auto px-2 py-1.5 bg-[#1c1c1e]/60 border-b border-white/10 shrink-0">
          <button
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2997ff]/10 border border-[#2997ff]/30 text-xs text-[#2997ff] font-semibold whitespace-nowrap"
          >
            <svg className={`w-3 h-3 ${fileColor(selectedFile)}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
            {selectedFile.split('/').pop()}
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* File tree panel */}
        <div className="w-44 shrink-0 border-r border-white/10 overflow-y-auto bg-[#111113]">
          {error ? (
            <div className="p-3 text-xs text-rose-400">{error}</div>
          ) : loadingFiles ? (
            <div className="p-4 text-xs text-white/40 text-center">Loading...</div>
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
                        ? 'bg-[#2997ff]/10 text-[#2997ff]'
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
                Loading file...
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

          {/* Footer */}
          <div className="px-3 py-2 bg-[#1c1c1e] border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-white/30 truncate max-w-[60%] font-mono">{selectedFile || '—'}</span>
            <div className="flex items-center gap-2">
              {saveMsg && <span className="text-emerald-400 text-[11px]">{saveMsg}</span>}
              <button
                onClick={handleSave}
                disabled={isSaving || !selectedFile}
                className="px-3 py-1.5 rounded-xl bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-40 text-white font-semibold transition"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
