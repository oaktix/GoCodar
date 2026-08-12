'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();
  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setError('Please enter a valid API key.');
      return;
    }
    setError(null);
    connectAiKey(provider, apiKey.trim());
    setSaved(true);
    setApiKey('');
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 text-white font-sans space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/10">
            <svg className="w-6 h-6 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 0121 9z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">AI Key Management (BYOK)</h3>
            <p className="text-xs text-white/60">
              {isConnected ? `Connected to ${user?.aiProvider || 'AI Provider'}` : 'No AI Key Configured'}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
            isConnected
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          {isConnected ? 'Attached' : 'Missing'}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">Select AI Provider</label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
          >
            <option value="openrouter">OpenRouter (Recommended - Access Claude, GPT-4, Gemini)</option>
            <option value="openai">OpenAI (GPT-4o, GPT-4 Turbo)</option>
            <option value="anthropic">Anthropic (Claude 3.5 Sonnet)</option>
            <option value="gemini">Google Gemini Pro</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">API Key Secret</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isConnected ? '•••••••••••••••• (Key Encrypted & Active)' : 'Paste sk-or-v1-... key'}
            className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
          />
        </div>

        {error && (
          <p className="text-xs text-rose-400">{error}</p>
        )}

        {saved && (
          <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            AI Key updated successfully!
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3 px-4 rounded-2xl text-xs font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition shadow-md"
        >
          {isConnected ? 'Update AI Key' : 'Save & Attach Key'}
        </button>
      </form>
    </div>
  );
}
