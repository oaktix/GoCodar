'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export const PROVIDER_MODELS: Record<string, Array<{ id: string; name: string; tag?: string }>> = {
  openrouter: [
    { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet (Recommended)', tag: 'Fast & Smart' },
    { id: 'openai/gpt-4o', name: 'OpenAI GPT-4o', tag: 'Omni' },
    { id: 'google/gemini-pro-1.5', name: 'Google Gemini 1.5 Pro', tag: '1M Context' },
    { id: 'deepseek/deepseek-coder', name: 'DeepSeek Coder V2', tag: 'Code Focus' },
    { id: 'meta-llama/llama-3.1-70b-instruct', name: 'Llama 3.1 70B', tag: 'Open Weight' },
  ],
  openai: [
    { id: 'gpt-4o', name: 'GPT-4o (Flagship)', tag: 'Best' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', tag: 'Fast & Cheap' },
    { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', tag: '128k Context' },
  ],
  anthropic: [
    { id: 'claude-3-5-sonnet-20240620', name: 'Claude 3.5 Sonnet', tag: 'Top Coding' },
    { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', tag: 'Lightweight' },
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', tag: 'Complex Reasoning' },
  ],
  gemini: [
    { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro', tag: '1M Context' },
    { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash', tag: 'Ultra Fast' },
  ],
};

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();
  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');
  const [selectedModel, setSelectedModel] = useState(user?.aiModel || PROVIDER_MODELS['openrouter'][0].id);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);

  // Update selected model list when provider changes
  useEffect(() => {
    const available = PROVIDER_MODELS[provider] || [];
    if (available.length > 0 && !available.some((m) => m.id === selectedModel)) {
      setSelectedModel(available[0].id);
    }
  }, [provider]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() && !isConnected) {
      setError('Please enter a valid API key.');
      return;
    }
    setError(null);
    connectAiKey(provider, apiKey.trim() || 'CONNECTED', selectedModel);
    setSaved(true);
    setApiKey('');
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 text-white font-sans space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/10">
            <svg className="w-6 h-6 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 0121 9z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">AI Provider & Model Selection (BYOK)</h3>
            <p className="text-xs text-white/60">
              {isConnected ? `Active: ${user?.aiProvider || 'OpenRouter'} (${user?.aiModel || 'Claude 3.5'})` : 'No AI Key Configured'}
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
        {/* Provider Select */}
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">AI Provider</label>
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

        {/* Model Selection Dropdown */}
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">Target AI Model</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
          >
            {(PROVIDER_MODELS[provider] || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} [{m.tag}]
              </option>
            ))}
          </select>
        </div>

        {/* API Key */}
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">
            API Key Secret {isConnected && <span className="text-white/40 font-normal">(Leave blank to keep current key)</span>}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isConnected ? '•••••••••••••••• (Key Attached)' : 'Paste sk-or-v1-... key'}
            className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
          />
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {saved && (
          <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            AI Settings & Model updated successfully!
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3 px-4 rounded-2xl text-xs font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition shadow-md"
        >
          {isConnected ? 'Save Provider & Model Preferences' : 'Save & Attach Key'}
        </button>
      </form>
    </div>
  );
}
