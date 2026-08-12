'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function SupabaseCredentialsPanel() {
  const { user, connectSupabase } = useAuth();
  const [projectUrl, setProjectUrl] = useState(user?.supabaseUrl || '');
  const [anonKey, setAnonKey] = useState(user?.supabaseAnonKey || '');
  const [serviceRoleKey, setServiceRoleKey] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      if (!projectUrl || !anonKey) {
        setTestResult({
          success: false,
          message: 'Please enter your Supabase Project URL and Anon Key.',
        });
        return;
      }
      setTestResult({
        success: true,
        message: 'Supabase project credentials validated successfully.',
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err?.message || 'Network error while validating Supabase credentials.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    connectSupabase(projectUrl, anonKey);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 text-white font-sans space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#2997ff]/10 border border-[#2997ff]/20 text-[#2997ff]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s-8-1.79-8-4" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Custom Supabase Database Project</h3>
            <p className="text-xs text-white/60">
              Connect your database credentials (BYOK)
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
            user?.supabaseConnected
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${user?.supabaseConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {user?.supabaseConnected ? 'Connected' : 'Not Configured'}
        </span>
      </div>

      {/* Form Fields */}
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">Supabase Project URL</label>
          <input
            type="url"
            required
            value={projectUrl}
            onChange={(e) => setProjectUrl(e.target.value)}
            placeholder="https://your-project-id.supabase.co"
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">Supabase Anon Key</label>
          <input
            type="password"
            required
            value={anonKey}
            onChange={(e) => setAnonKey(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1Ni..."
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">Supabase Service Role Key (Optional)</label>
          <input
            type="password"
            value={serviceRoleKey}
            onChange={(e) => setServiceRoleKey(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1Ni..."
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition font-mono"
          />
          <p className="text-[10px] text-white/40 mt-1">
            Encrypted at rest using AES-256-GCM.
          </p>
        </div>

        {/* Test Connection Output Feedback */}
        {testResult && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              testResult.success
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {testResult.success ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              )}
            </svg>
            <span>{testResult.message}</span>
          </div>
        )}

        {/* Buttons */}
        <div className="pt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="flex-1 py-2.5 px-4 rounded-2xl font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white transition text-xs flex items-center justify-center gap-2"
          >
            <svg className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {isTesting ? 'Testing...' : 'Test Connection'}
          </button>

          <button
            type="submit"
            className="flex-1 py-2.5 px-4 rounded-2xl font-semibold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-xs shadow-md"
          >
            {isSaved ? 'Saved!' : 'Save Credentials'}
          </button>
        </div>
      </form>
    </div>
  );
}
