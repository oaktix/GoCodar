'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { PROVIDER_MODELS_MAP, AiModelOption } from '@/lib/ai/models';
import { DEFAULT_CLIENT_OPENROUTER_MODEL } from '@/lib/ai/defaults';
import { retrieveAiKey } from '@/lib/security/key-store';
import { fetchLiveProviderModels } from '@/lib/ai/models-fetcher';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();

  // Step 1: Main Gateway Provider
  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');

  // Step 2: Vendor / Sub-provider filter (for OpenRouter)
  const [subProvider, setSubProvider] = useState<string>('all');

  // Step 3: Selected Model
  const [selectedModel, setSelectedModel] = useState(user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL);
  const [searchFilter, setSearchFilter] = useState('');

  // Real-time Provider Models State
  const [liveModels, setLiveModels] = useState<AiModelOption[]>(() => PROVIDER_MODELS_MAP[provider] || []);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);

  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);
  const isMissingKey = isConnected && !retrieveAiKey();

  // Real-time model fetcher function
  const loadModels = useCallback(async (prov: string, force: boolean = false) => {
    setIsLoadingModels(true);
    setError(null);
    try {
      const activeKey = apiKey.trim() || retrieveAiKey() || undefined;
      const models = await fetchLiveProviderModels(prov, activeKey, force);
      if (models && models.length > 0) {
        setLiveModels(models);
        setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        // If current selectedModel is not in the new provider list, switch to the first model
        if (!models.some((m) => m.id === selectedModel)) {
          setSelectedModel(models[0].id);
        }
      }
    } catch (err: any) {
      console.warn(`Error loading real-time models for ${prov}:`, err);
    } finally {
      setIsLoadingModels(false);
    }
  }, [apiKey, selectedModel]);

  // Always fetch real-time models whenever provider changes
  useEffect(() => {
    void loadModels(provider);
  }, [provider]);

  // Extract available vendors / sub-providers for Step 2 (OpenRouter)
  const availableSubProviders = useMemo(() => {
    if (provider !== 'openrouter') return [];

    const vendorSet = new Set<string>();
    liveModels.forEach((m) => {
      if (m.isFree) vendorSet.add('free');
      const vendor = m.id.split('/')[0];
      if (vendor) vendorSet.add(vendor.toLowerCase());
    });

    const priorityOrder = ['all', 'free', 'anthropic', 'openai', 'google', 'meta-llama', 'deepseek', 'mistralai', 'qwen', 'cohere', 'perplexity'];
    const extraVendors = Array.from(vendorSet).filter((v) => !priorityOrder.includes(v)).sort();

    return [...priorityOrder.filter((v) => v === 'all' || vendorSet.has(v)), ...extraVendors];
  }, [provider, liveModels]);

  // Compute final model list based on Step 1 (Provider), Step 2 (Sub-provider), and Step 3 (Search text)
  const filteredModels = useMemo(() => {
    return liveModels.filter((m) => {
      // Step 2 sub-provider filter
      if (provider === 'openrouter' && subProvider !== 'all') {
        if (subProvider === 'free') {
          if (!m.isFree && !m.id.endsWith(':free')) return false;
        } else {
          const vendor = m.id.split('/')[0]?.toLowerCase();
          if (vendor !== subProvider) return false;
        }
      }

      // Step 3 search text filter
      if (!searchFilter.trim()) return true;
      const q = searchFilter.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.category && m.category.toLowerCase().includes(q))
      );
    });
  }, [liveModels, provider, subProvider, searchFilter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = apiKey.trim();
    if (!isConnected && !trimmedKey) {
      setError('Please enter a valid API key.');
      return;
    }
    setError(null);
    connectAiKey(provider, trimmedKey || (retrieveAiKey() || ''), selectedModel);
    setSaved(true);
    setApiKey('');
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="rounded bg-[#070724] border border-white/10 p-5 space-y-5 text-white font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold tracking-tight text-white uppercase font-mono">
              AI PROVIDER & REAL-TIME MODELS
            </h3>
            <ShimmerBadge text="LIVE SYNC" variant="together" />
          </div>
          <p className="text-xs text-white/50 mt-0.5">
            {isConnected
              ? `Active: ${user?.aiProvider || 'OpenRouter'} (${user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL})`
              : 'Bring Your Own Key (BYOK) — encrypted locally in your browser memory.'}
          </p>
        </div>

        {/* Real-time Status & Sync CTA */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadModels(provider, true)}
            disabled={isLoadingModels}
            className="px-2.5 py-1 rounded bg-[#010120] hover:bg-white/5 border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/70 hover:text-white transition flex items-center gap-1.5 disabled:opacity-40"
            title="Fetch latest models from provider in real time"
          >
            <svg className={`w-3 h-3 ${isLoadingModels ? 'animate-spin text-[#c8f6f9]' : 'text-white/50'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isLoadingModels ? 'SYNCING...' : 'SYNC MODELS'}</span>
          </button>

          <span
            className={`px-2.5 py-1 rounded text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 ${
              isMissingKey
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : isConnected
                ? 'bg-[#c8f6f9]/10 text-[#c8f6f9] border border-[#c8f6f9]/25'
                : 'bg-white/5 text-white/40 border border-white/10'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isMissingKey ? 'bg-amber-400 animate-pulse' : isConnected ? 'bg-[#c8f6f9]' : 'bg-rose-400'}`} />
            {isMissingKey ? 'Re-enter Key' : isConnected ? 'Key Attached' : 'Key Missing'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Missing key alert */}
        {isMissingKey && (
          <div className="flex items-start gap-3 p-3 rounded bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 font-mono">
            <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>Session reset: Please re-enter your <strong>{user?.aiProvider || 'OpenRouter'}</strong> key below to restore AI streaming.</span>
          </div>
        )}

        {/* ── STEP 1: Main Gateway Provider ───────────────────────────────────── */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-mono uppercase tracking-wider text-white/70">
              Step 1: Primary AI Provider Gateway
            </label>
            <span className="text-[10px] font-mono text-[#c8f6f9]">
              {liveModels.length} models live
            </span>
          </div>
          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSubProvider('all');
              setSearchFilter('');
            }}
            className="w-full px-4 py-2.5 rounded bg-[#010120] border border-white/10 text-xs text-white focus:outline-none focus:border-[#ef2cc1] transition font-mono"
          >
            <option value="openrouter">OpenRouter (Real-time: Claude, GPT-4o, Gemini, DeepSeek, Llama 3.3, Qwen, Mistral)</option>
            <option value="openai">OpenAI Direct API (Live Models: GPT-4o, o1, o3-mini, GPT-4 Turbo)</option>
            <option value="anthropic">Anthropic Direct API (Live Models: Claude 3.7 Sonnet, 3.5 Sonnet, Haiku, Opus)</option>
            <option value="gemini">Google Gemini Direct API (Live Models: Gemini 2.5 Flash, 2.0 Flash, 1.5 Pro)</option>
          </select>
        </div>

        {/* ── STEP 2: Vendor / Sub-Provider Filter (for OpenRouter) ───────────── */}
        {provider === 'openrouter' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="text-white/70 uppercase tracking-wider text-[11px]">
                Step 2: Filter by Vendor
              </label>
              {isLoadingModels && (
                <span className="text-[11px] text-[#c8f6f9] flex items-center gap-1">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Fetching live OpenRouter catalog...
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 p-2 rounded bg-[#010120] border border-white/10 font-mono">
              {availableSubProviders.map((vendor) => {
                const isSelected = subProvider === vendor;
                const label =
                  vendor === 'all'
                    ? `ALL (${liveModels.length})`
                    : vendor === 'free'
                    ? '⚡ FREE'
                    : vendor.toUpperCase();
                return (
                  <button
                    key={vendor}
                    type="button"
                    onClick={() => setSubProvider(vendor)}
                    className={`px-2.5 py-1 rounded text-[10px] font-semibold tracking-wider transition ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── STEP 3: Model Search & Target Selection ─────────────────────────── */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <label className="block text-white/70 uppercase tracking-wider text-[11px]">
              Step 3: Target Model ({filteredModels.length} of {liveModels.length} models)
            </label>
            {lastSyncedTime && (
              <span className="text-[10px] text-white/40">
                Synced at {lastSyncedTime}
              </span>
            )}
          </div>

          {/* Search Box */}
          <div className="relative">
            <svg className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="FILTER REAL-TIME MODELS (E.G. CLAUDE-3.5, DEEPSEEK-R1, LLAMA-3.3, GPT-4O)..."
              className="w-full pl-9 pr-3 py-2 rounded bg-[#010120] border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#ef2cc1] transition font-mono uppercase tracking-wider"
            />
          </div>

          {/* Model Selection Dropdown */}
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            size={Math.min(Math.max(filteredModels.length, 3), 8)}
            className="w-full px-3 py-2 rounded bg-[#010120] border border-white/10 text-xs text-white focus:outline-none focus:border-[#ef2cc1] transition font-mono space-y-1 overflow-y-auto"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id} className="py-1 px-2 rounded hover:bg-white/10">
                {m.name} {m.contextWindow ? `[${m.contextWindow}]` : ''}
              </option>
            ))}
          </select>

          <div className="p-2.5 rounded bg-[#010120] border border-white/10 text-[11px] font-mono flex items-center justify-between">
            <span className="text-white/40 uppercase tracking-wider">ACTIVE SELECTION:</span>
            <span className="text-[#c8f6f9] font-semibold truncate ml-2">{selectedModel}</span>
          </div>
        </div>

        {/* ── API Key Input ────────────────────────────────────────────────────── */}
        <div className="space-y-1.5 font-mono">
          <label className="block text-xs uppercase tracking-wider text-white/70">
            API Key Secret {isConnected && <span className="text-white/40 normal-case">(Leave blank to keep existing key)</span>}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isConnected ? '•••••••••••••••• (Key Attached)' : 'Paste API Key secret'}
            className="w-full px-4 py-2.5 rounded bg-[#010120] border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#ef2cc1] transition"
          />
        </div>

        {error && <p className="text-xs text-rose-400 font-mono">{error}</p>}

        {saved && (
          <p className="text-xs text-[#c8f6f9] font-mono uppercase tracking-wider flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Provider and model selection updated in real time.
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3 px-4 rounded text-xs font-mono uppercase tracking-wider font-semibold bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 text-white transition shadow-md shadow-[#ef2cc1]/20 active:scale-[0.99]"
        >
          {isConnected ? 'SAVE MODEL PREFERENCE' : 'SAVE & ATTACH API KEY'}
        </button>
      </form>
    </div>
  );
}
