'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { PROVIDER_MODELS_MAP, AiModelOption } from '@/lib/ai/models';
import { retrieveAiKey } from '@/lib/security/key-store';

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();
  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');
  const [selectedModel, setSelectedModel] = useState(user?.aiModel || PROVIDER_MODELS_MAP['openrouter'][0].id);
  const [searchFilter, setSearchFilter] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);
  // Detect broken session: profile says connected but no actual key stored
  const isMissingKey = isConnected && !retrieveAiKey();
  const availableModels = PROVIDER_MODELS_MAP[provider] || [];

  // Filter models based on search term
  const filteredModels = availableModels.filter(
    (m) =>
      m.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      m.id.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (m.category && m.category.toLowerCase().includes(searchFilter.toLowerCase()))
  );

  // Reset selected model if invalid for current provider
  useEffect(() => {
    if (availableModels.length > 0 && !availableModels.some((m) => m.id === selectedModel)) {
      setSelectedModel(availableModels[0].id);
    }
  }, [provider]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setError('Please enter a valid API key.');
      return;
    }
    setError(null);
    connectAiKey(provider, trimmedKey, selectedModel);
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
            <h3 className="text-sm font-bold text-white">AI Provider & Complete Model Selector (BYOK)</h3>
            <p className="text-xs text-white/60">
              {isConnected
                ? `Active: ${user?.aiProvider || 'OpenRouter'} (${user?.aiModel || 'Claude 3.5 Sonnet'})`
                : 'No AI Key Configured'}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
            isMissingKey
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : isConnected
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isMissingKey ? 'bg-amber-400 animate-pulse' : isConnected ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          {isMissingKey ? 'Re-enter Key' : isConnected ? 'Attached' : 'Missing'}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Missing key warning */}
        {isMissingKey && (
          <div className="flex items-start gap-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
            <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>Your API key was lost (session reset). Please re-enter your <strong>{user?.aiProvider || 'OpenRouter'}</strong> key below to restore AI chat.</span>
          </div>
        )}

        {/* Provider Select */}
        <div>
          <label className="block text-xs font-medium text-white/70 mb-1.5">AI Provider</label>
          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSearchFilter('');
            }}
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
          >
            <option value="openrouter">OpenRouter (All Catalog: Claude, GPT-4o, Gemini, DeepSeek, Llama 3.3, Qwen, Codestral)</option>
            <option value="openai">OpenAI (Full Suite: GPT-4o, GPT-4o Mini, o1 Preview, o1 Mini, GPT-4 Turbo)</option>
            <option value="anthropic">Anthropic (Full Suite: Claude 3.5 Sonnet, 3.5 Haiku, 3 Opus, 3 Haiku)</option>
            <option value="gemini">Google Gemini (Full Suite: Gemini 2.0 Flash Exp, 1.5 Pro, 1.5 Flash, 1.5 Flash 8B)</option>
          </select>
        </div>

        {/* Model Filter / Search Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-white/70">Select Target Model ({filteredModels.length} available)</label>
            <span className="text-[10px] text-white/40">{availableModels.length} models total</span>
          </div>

          <div className="relative mb-2">
            <svg className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search models (e.g. Sonnet, DeepSeek, Llama, o1)..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
            />
          </div>

          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            size={Math.min(filteredModels.length, 8)}
            className="w-full px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition font-mono space-y-1"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id} className="py-1 px-2 rounded hover:bg-[#2997ff]/20">
                {m.name} {m.contextWindow ? `(${m.contextWindow})` : ''}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-white/40 mt-1">Selected ID: <code className="text-[#2997ff] font-mono">{selectedModel}</code></p>
        </div>

        {/* API Key Input */}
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
          {isConnected ? 'Save Model & Provider Preferences' : 'Save & Attach Key'}
        </button>
      </form>
    </div>
  );
}
