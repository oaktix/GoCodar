'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { isSupabasePublishableKey, isSupabaseSecretKey, validateUserSupabaseConnection } from '@/lib/supabase/user-client';

export function SupabaseCredentialsPanel() {
  const { user, connectSupabase } = useAuth();
  const [projectUrl, setProjectUrl] = useState(user?.supabaseUrl || '');
  const [publishableKey, setPublishableKey] = useState(user?.supabasePublishableKey || '');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  // Only the publishable key is accepted. Secret keys are server-only and must never be entered here.
  const validateInputs = (): string | null => {
    if (!projectUrl.trim() || !publishableKey.trim()) return 'Enter your project URL and publishable key.';
    if (isSupabaseSecretKey(publishableKey)) {
      return 'That is a secret key. Paste the publishable key instead (starts with sb_publishable_). Secret keys are never stored in the browser.';
    }
    if (!isSupabasePublishableKey(publishableKey)) {
      return 'This does not look like a Supabase publishable key (expected sb_publishable_...).';
    }
    return null;
  };

  const handleTestConnection = async () => {
    setTestResult(null);
    const problem = validateInputs();
    setKeyError(problem);
    if (problem) return;

    setIsTesting(true);
    const result = await validateUserSupabaseConnection({
      supabaseUrl: projectUrl.trim(),
      publishableKey: publishableKey.trim(),
    });
    setIsTesting(false);
    setTestResult(
      result.valid
        ? { success: true, message: 'Connected. Your project answered the REST health check.' }
        : { success: false, message: result.error || 'Could not reach this project. Check the URL and key.' }
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validateInputs();
    setKeyError(problem);
    if (problem) return;
    connectSupabase(projectUrl.trim(), publishableKey.trim());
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
          <label htmlFor="sb-pub" className="block text-xs font-medium text-white/70 mb-1.5">Publishable key</label>
          <input
            id="sb-pub"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            value={publishableKey}
            onChange={(e) => {
              setPublishableKey(e.target.value);
              setKeyError(null);
            }}
            placeholder="sb_publishable_..."
            aria-describedby="sb-pub-help"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997ff] transition font-mono"
          />
          <p id="sb-pub-help" className="text-[10px] text-white/45 mt-1">
            Safe to store on this device. Never paste a secret key (sb_secret_...) here.
          </p>
          {keyError && (
            <p role="alert" className="text-[11px] text-rose-400 mt-1.5">
              {keyError}
            </p>
          )}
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
