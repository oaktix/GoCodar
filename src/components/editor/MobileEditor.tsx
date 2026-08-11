'use client';

import React, { useState } from 'react';

export function MobileEditor() {
  const [selectedFile, setSelectedFile] = useState('src/app/page.tsx');
  const [searchQuery, setSearchQuery] = useState('');
  const [content, setContent] = useState(`// Selected: src/app/page.tsx\nexport default function Page() {\n  return <h1>GoCodar AI Workspace</h1>;\n}`);
  const [isSaved, setIsSaved] = useState(false);

  const allFiles = [
    'src/app/page.tsx',
    'src/app/layout.tsx',
    'src/app/globals.css',
    'src/app/pricing/page.tsx',
    'src/app/app/admin/diagnostics/page.tsx',
    'src/components/agent/ChatView.tsx',
    'src/components/auth/AuthModal.tsx',
    'src/components/git/GitDeployPanel.tsx',
    'src/components/github/GitHubConnectPanel.tsx',
    'src/components/landing/LandingPage.tsx',
    'src/components/layout/Header.tsx',
    'src/components/layout/BottomNav.tsx',
    'src/components/layout/PromptsManager.tsx',
    'src/components/workspace/MainWorkspace.tsx',
    'src/components/workspace/SupabaseCredentialsPanel.tsx',
    'src/lib/agent/runtime.ts',
    'src/lib/auth/auth-context.tsx',
    'src/lib/db/schema.sql',
    'src/lib/errors/normalized-errors.ts',
    'src/lib/notifications/push-service.ts',
    'src/lib/pricing/entitlements.ts',
    'src/lib/pricing/types.ts',
    'src/lib/pricing/usage-tracker.ts',
    'src/lib/sandbox/managed-sandbox-provider.ts',
    'src/lib/sandbox/runner.ts',
    'src/lib/sandbox/sandbox-provider.ts',
    'src/lib/security/scanner.ts',
    'src/lib/storage/cleanup.ts',
    'src/lib/storage/cloudinary-provider.ts',
    'src/lib/storage/storage-provider.ts',
    'src/lib/theme/context.tsx',
    'public/manifest.json',
    'public/sw.js',
    '.agent/MEMORY.md',
    '.agent/REQUIREMENTS.md',
  ];

  const filteredFiles = allFiles.filter((f) =>
    f.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-black text-white font-sans overflow-hidden">
      {/* File Search & Filter Bar */}
      <div className="p-3 bg-[#1c1c1e] border-b border-white/10 flex items-center gap-2">
        <div className="relative flex-1">
          <svg className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files in repository..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-400 transition"
          />
        </div>
      </div>

      {/* Scrollable File Strip */}
      <div className="flex items-center space-x-1.5 overflow-x-auto p-2 bg-[#1c1c1e]/60 border-b border-white/10 shrink-0">
        {filteredFiles.length === 0 ? (
          <span className="text-xs text-white/40 px-2">No matching files found</span>
        ) : (
          filteredFiles.map((f) => (
            <button
              key={f}
              onClick={() => setSelectedFile(f)}
              className={`px-3 py-1.5 text-xs rounded-xl whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                selectedFile === f
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold'
                  : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              {f.split('/').pop()}
            </button>
          ))
        )}
      </div>

      {/* Code Editor Body */}
      <div className="flex-1 p-4 font-mono text-xs overflow-auto bg-black leading-relaxed">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full h-full bg-transparent text-[#f5f5f7] focus:outline-none resize-none"
          spellCheck={false}
        />
      </div>

      {/* Editor Footer & Save Action */}
      <div className="p-3 bg-[#1c1c1e] border-t border-white/10 flex items-center justify-between text-xs">
        <span className="font-mono text-white/60 truncate max-w-[220px] sm:max-w-md">{selectedFile}</span>
        <button
          onClick={handleSave}
          className="bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-semibold px-4 py-1.5 rounded-xl hover:opacity-90 transition text-xs shadow-md"
        >
          {isSaved ? 'Saved!' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
