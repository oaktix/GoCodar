'use client';

import React, { useEffect, useState } from 'react';
import { Header } from '@/components/layout/Header';

export default function AdminDiagnosticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/diagnostics')
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch diagnostics:', err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
      <Header />

      <main className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Infrastructure Diagnostics</h1>
            <p className="text-xs text-white/60">Development & Control Plane Health Monitor</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping"></span>
            <span className="text-xs text-emerald-400 font-semibold">Supabase Free Allocation Optimized</span>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-white/60 animate-pulse">Loading real-time health metrics...</p>
        ) : !data ? (
          <p className="text-xs text-rose-400">Failed to load platform diagnostics metrics.</p>
        ) : (
          <>
            {/* Grid Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10">
                <h3 className="text-xs text-white/50 uppercase font-semibold">Database Rows</h3>
                <p className="text-3xl font-extrabold text-cyan-400 mt-1">{data.supabase.estimatedDatabaseRows}</p>
                <span className="text-[10px] text-white/40">Control Plane Tables</span>
              </div>

              <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10">
                <h3 className="text-xs text-white/50 uppercase font-semibold">Cloudinary Storage</h3>
                <p className="text-3xl font-extrabold text-teal-400 mt-1">
                  {(data.cloudinary.totalStorageBytes / (1024 * 1024)).toFixed(1)} MB
                </p>
                <span className="text-[10px] text-white/40">{data.cloudinary.totalAssetsCount} Assets Tracked</span>
              </div>

              <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10">
                <h3 className="text-xs text-white/50 uppercase font-semibold">Temporary Assets</h3>
                <p className="text-3xl font-extrabold text-amber-400 mt-1">{data.cloudinary.temporaryAssetCount}</p>
                <span className="text-[10px] text-white/40">Auto Cleanup Active</span>
              </div>

              <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10">
                <h3 className="text-xs text-white/50 uppercase font-semibold">Sandbox Execution</h3>
                <p className="text-3xl font-extrabold text-emerald-400 mt-1">{data.sandbox.averageExecutionTimeSec}s</p>
                <span className="text-[10px] text-white/40">Avg Isolated Run Duration</span>
              </div>
            </div>

            {/* Detail Sections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Supabase Optimization */}
              <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 space-y-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <svg className="w-5 h-5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Supabase Free Tier Control Plane
                </h3>

                <div>
                  <h4 className="text-xs font-semibold text-white/70 mb-2 uppercase">Largest Control Plane Tables</h4>
                  <div className="space-y-2">
                    {data.supabase.largestTables.map((t: any) => (
                      <div key={t.tableName} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-white/5 border border-white/5">
                        <span className="font-mono text-cyan-300">{t.tableName}</span>
                        <span className="text-white/60">{t.rowCount} rows ({t.estSizeBytes})</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <h4 className="text-xs font-semibold text-white/70 mb-1">Optimizations Applied</h4>
                  <ul className="text-xs text-white/60 list-disc list-inside space-y-1">
                    {data.supabase.realtimeOptimizations.map((opt: string, idx: number) => (
                      <li key={idx}>{opt}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Cloudinary & Sandbox Details */}
              <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
                    <svg className="w-5 h-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                    </svg>
                    Cloudinary Asset Management
                  </h3>
                  <div className="text-xs text-white/80 space-y-2">
                    <div className="flex justify-between p-2.5 rounded-xl bg-white/5">
                      <span>Cleanup Status:</span>
                      <span className="font-semibold text-emerald-400 uppercase">{data.cloudinary.cleanupStatus}</span>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-white/5">
                      <span>Assets Cleaned (24h):</span>
                      <span>{data.cloudinary.cleanedAssetsLast24h}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
                    <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    Isolated Sandbox Execution
                  </h3>
                  <div className="text-xs text-white/80 space-y-2">
                    <div className="flex justify-between p-2.5 rounded-xl bg-white/5">
                      <span>Execution Provider:</span>
                      <span className="font-mono text-cyan-300">{data.sandbox.provider}</span>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-white/5">
                      <span>Service Role Key Isolation:</span>
                      <span className="text-emerald-400 font-semibold">Protected</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
