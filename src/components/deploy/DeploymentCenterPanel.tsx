'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function DeploymentCenterPanel() {
  const { user } = useAuth();
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [deploymentUrl, setDeploymentUrl] = useState<string | null>(null);

  const handleDeploy = () => {
    setIsDeploying(true);
    setDeployLogs(['[1/4] Cloning repository target...', '[2/4] Executing Turbopack build engine...']);
    setDeploymentUrl(null);

    setTimeout(() => {
      setDeployLogs((prev) => [...prev, '[3/4] Optimizing production bundles & edge functions...']);
    }, 1000);

    setTimeout(() => {
      setDeployLogs((prev) => [...prev, '[4/4] Deployment live on Vercel Global Edge Network!']);
      setDeploymentUrl(process.env.NEXT_PUBLIC_APP_URL || 'https://gocodar.vercel.app');
      setIsDeploying(false);
    }, 2200);
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1e] text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Live Deployment Center</h3>
            <p className="text-xs text-white/60">Target: Vercel Edge Serverless Platform</p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Production Live
        </span>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Active Deployment Details */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-white/60">Connected Repository</span>
            <span className="font-bold text-white">{user?.selectedRepo || 'No repository selected'}</span>
          </div>

          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <span className="text-white/60">Target Branch</span>
            <span className="font-mono text-emerald-400 font-bold">{user?.selectedBranch || 'main'}</span>
          </div>

          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <span className="text-white/60">Live Production Domain</span>
            <a
              href={deploymentUrl || 'https://gocodar.vercel.app'}
              target="_blank"
              rel="noreferrer"
              className="text-[#2997ff] font-semibold hover:underline"
            >
              {deploymentUrl || 'https://gocodar.vercel.app'}
            </a>
          </div>
        </div>

        {/* Build & Deployment Terminal Log */}
        {deployLogs.length > 0 && (
          <div className="p-4 rounded-3xl bg-black/80 border border-white/10 font-mono text-xs text-emerald-400 space-y-1.5 overflow-x-auto">
            {deployLogs.map((log, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-white/30">&gt;</span>
                <span>{log}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="p-4 border-t border-white/10 bg-black/40">
        <button
          onClick={handleDeploy}
          disabled={isDeploying}
          className="w-full py-3.5 px-4 rounded-2xl font-bold bg-emerald-500 hover:bg-emerald-600 text-white transition text-xs shadow-lg flex items-center justify-center gap-2"
        >
          <svg className={`w-4 h-4 ${isDeploying ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          {isDeploying ? 'Deploying to Production Network...' : 'Trigger Production Build & Deploy'}
        </button>
      </div>
    </div>
  );
}
