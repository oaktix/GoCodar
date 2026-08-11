'use client';

import React, { useState } from 'react';

interface CommitItem {
  hash: string;
  message: string;
  author: string;
  timestamp: string;
  pushedToGitHub: boolean;
}

export function GitDeployPanel() {
  const [activeSubTab, setActiveSubTab] = useState<'diff' | 'history'>('diff');
  const [isPushing, setIsPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const commits: CommitItem[] = [
    {
      hash: 'e8b6f46',
      message: 'feat: add SupabaseCredentialsPanel allowing users to configure custom Supabase project credentials (BYOK)',
      author: 'oaktix',
      timestamp: '10 mins ago',
      pushedToGitHub: true,
    },
    {
      hash: '686c1fc',
      message: 'feat: add Auth registration/login, GitHub connection panel, homepage pricing section, header logo and menu',
      author: 'oaktix',
      timestamp: '25 mins ago',
      pushedToGitHub: true,
    },
    {
      hash: '52a29e3',
      message: 'feat: add GoCodar brand logo and PWA icons, update manifest and metadata',
      author: 'oaktix',
      timestamp: '40 mins ago',
      pushedToGitHub: true,
    },
    {
      hash: '81471f4',
      message: 'config: set production domain to https://gocodar.vercel.app in env and metadata',
      author: 'oaktix',
      timestamp: '1 hour ago',
      pushedToGitHub: true,
    },
  ];

  const mockDiff = [
    { type: 'header', text: '--- a/src/app/layout.tsx' },
    { type: 'header', text: '+++ b/src/app/layout.tsx' },
    { type: 'context', text: '@@ -5,6 +5,12 @@ export const metadata: Metadata = {' },
    { type: 'normal', text: '   metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://gocodar.vercel.app"),' },
    { type: 'context', text: '   title: "GoCodar - AI Development Workspace",' },
    { type: 'del', text: '-  description: "Mobile-first PWA AI development workspace runtime.",' },
    { type: 'add', text: '+  description: "Bring your own AI provider. We provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.",' },
    { type: 'context', text: '   manifest: "/manifest.json",' },
    { type: 'add', text: '+  icons: {' },
    { type: 'add', text: '+    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],' },
    { type: 'add', text: '+  },' },
  ];

  const handlePush = () => {
    setIsPushing(true);
    setPushStatus(null);
    setTimeout(() => {
      setIsPushing(false);
      setPushStatus('All changes committed and pushed to GitHub (origin/master)');
    }, 1200);
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1e] text-white font-sans overflow-hidden">
      {/* Header & Sub-Tab Switcher */}
      <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-white/5 border border-white/10">
            <svg className="w-5 h-5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Source Control & Deployment</h3>
            <p className="text-[11px] text-white/60">GitHub Repository: oaktix/GoCodar</p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-xs">
          <button
            onClick={() => setActiveSubTab('diff')}
            className={`px-3 py-1 rounded-lg font-semibold transition ${
              activeSubTab === 'diff'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Git Diff
          </button>

          <button
            onClick={() => setActiveSubTab('history')}
            className={`px-3 py-1 rounded-lg font-semibold transition ${
              activeSubTab === 'history'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Push History
          </button>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeSubTab === 'diff' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-white/60">
              <span>Staged & Modified Changes (1 file)</span>
              <span className="font-mono text-emerald-400">+5 lines / -1 line</span>
            </div>

            {/* Code Diff Box */}
            <div className="p-3 rounded-2xl bg-black/60 border border-white/10 font-mono text-xs overflow-x-auto space-y-1">
              {mockDiff.map((line, idx) => {
                if (line.type === 'header') {
                  return <div key={idx} className="text-white/40 font-bold">{line.text}</div>;
                }
                if (line.type === 'context') {
                  return <div key={idx} className="text-cyan-400/80">{line.text}</div>;
                }
                if (line.type === 'add') {
                  return <div key={idx} className="text-emerald-400 bg-emerald-500/10 px-1 rounded">{line.text}</div>;
                }
                if (line.type === 'del') {
                  return <div key={idx} className="text-rose-400 bg-rose-500/10 px-1 rounded">{line.text}</div>;
                }
                return <div key={idx} className="text-white/80">{line.text}</div>;
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
              Recent Push & Commit History
            </div>

            <div className="space-y-2.5">
              {commits.map((c) => (
                <div key={c.hash} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-cyan-400">{c.hash}</span>
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-semibold">
                      Pushed to GitHub
                    </span>
                  </div>
                  <p className="text-white/90 font-medium leading-relaxed">{c.message}</p>
                  <div className="flex items-center justify-between text-[10px] text-white/50 pt-1">
                    <span>Author: @{c.author}</span>
                    <span>{c.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Push Action */}
      <div className="p-4 border-t border-white/10 bg-black/40 space-y-2 text-xs">
        {pushStatus && (
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>{pushStatus}</span>
          </div>
        )}

        <button
          onClick={handlePush}
          disabled={isPushing}
          className="w-full py-3 px-4 rounded-2xl font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 hover:opacity-90 transition text-xs shadow-md flex items-center justify-center gap-2"
        >
          <svg className={`w-4 h-4 ${isPushing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          {isPushing ? 'Pushing to GitHub...' : 'Push Staged Changes to GitHub'}
        </button>
      </div>
    </div>
  );
}
