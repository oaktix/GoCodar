'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { PROVIDER_MODELS_MAP, OPENROUTER_MODELS, AiModelOption } from '@/lib/ai/models';
import { DEFAULT_CLIENT_OPENROUTER_MODEL } from '@/lib/ai/defaults';
import { retrieveAiKey } from '@/lib/security/key-store';

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();
  
  // Step 1: Main Gateway Provider
  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');
  
  // Step 2: Vendor / Sub-provider filter
  const [subProvider, setSubProvider] = useState<string>('all');

  // Step 3: Selected Model
  const [selectedModel, setSelectedModel] = useState(user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL);
  const [searchFilter, setSearchFilter] = useState('');
  
  // Dynamic OpenRouter models state
  const [fetchedOpenRouterModels, setFetchedOpenRouterModels] = useState<AiModelOption[]>(OPENROUTER_MODELS);
  const [isLoadingModels, setIsLoadingModels] = useState(false);

  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);
  const isMissingKey = isConnected && !retrieveAiKey();

  // Fetch all 400+ live OpenRouter models on mount or when selecting openrouter
  useEffect(() => {
    if (provider === 'openrouter') {
      setIsLoadingModels(true);
      fetch('https://openrouter.ai/api/v1/models')
        .then((res) => res.json())
        .then((data) => {
          if (data && Array.isArray(data.data) && data.data.length > 0) {
            const mapped: AiModelOption[] = data.data.map((m: any) => {
              const vendor = m.id.split('/')[0] || 'other';
              const isFree = m.id.endsWith(':free');
              return {
                id: m.id,
                name: `${m.name || m.id}${isFree ? ' (FREE)' : ''}`,
                category: isFree ? 'free' : vendor.toLowerCase(),
                contextWindow: m.context_length ? `${Math.round(m.context_length / 1000)}k` : undefined,
                isFree,
              };
            });
            setFetchedOpenRouterModels(mapped);
          }
        })
        .catch(() => {
          // Keep static fallback OPENROUTER_MODELS if network fails
        })
        .finally(() => setIsLoadingModels(false));
    }
  }, [provider]);

  // Extract available vendors / sub-providers for Step 2
  const availableSubProviders = useMemo(() => {
    if (provider !== 'openrouter') return [];
    
    const vendorSet = new Set<string>();
    fetchedOpenRouterModels.forEach((m) => {
      if (m.isFree) vendorSet.add('free');
      const vendor = m.id.split('/')[0];
      if (vendor) vendorSet.add(vendor.toLowerCase());
    });

    const priorityOrder = ['all', 'free', 'anthropic', 'openai', 'google', 'meta-llama', 'deepseek', 'mistralai', 'qwen', 'cohere', 'perplexity'];
    const extraVendors = Array.from(vendorSet).filter((v) => !priorityOrder.includes(v)).sort();

    return [...priorityOrder.filter((v) => v === 'all' || vendorSet.has(v)), ...extraVendors];
  }, [provider, fetchedOpenRouterModels]);

  // Compute final model list based on Step 1 (Provider), Step 2 (Sub-provider), and Step 3 (Search text)
  const availableModels = useMemo(() => {
    if (provider === 'openrouter') return fetchedOpenRouterModels;
    return PROVIDER_MODELS_MAP[provider] || [];
  }, [provider, fetchedOpenRouterModels]);

  const filteredModels = useMemo(() => {
    return availableModels.filter((m) => {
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
  }, [availableModels, provider, subProvider, searchFilter]);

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
    <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 text-white font-sans space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/10">
            <svg className="w-6 h-6 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 0121 9z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">3-Step AI Model Catalog (400+ OpenRouter Models)</h3>
            <p className="text-xs text-white/50">
              {isConnected
                ? `Active: ${user?.aiProvider || 'OpenRouter'} (${user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL})`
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

      <form onSubmit={handleSave} className="space-y-5">
        {/* Missing key alert */}
        {isMissingKey && (
          <div className="flex items-start gap-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
            <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>Your API key was lost (session reset). Please re-enter your <strong>{user?.aiProvider || 'OpenRouter'}</strong> key below to restore AI chat.</span>
          </div>
        )}

        {/* ── STEP 1: Main Gateway Provider ───────────────────────────────────── */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-white/70">
            Step 1: Primary AI Provider Gateway
          </label>
          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSubProvider('all');
              setSearchFilter('');
            }}
            className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition"
          >
            <option value="openrouter">OpenRouter (400+ Models: Claude, GPT-4o, Gemini, DeepSeek, Llama 3.3, Qwen, Mistral)</option>
            <option value="openai">OpenAI Direct API (GPT-4o, o1 Preview, GPT-4 Turbo)</option>
            <option value="anthropic">Anthropic Direct API (Claude 3.5 Sonnet, Haiku, Opus)</option>
            <option value="gemini">Google Gemini Direct API (Gemini 2.0 Flash, 1.5 Pro, Flash)</option>
          </select>
        </div>

        {/* ── STEP 2: Vendor / Sub-Provider Filter (for OpenRouter) ───────────── */}
        {provider === 'openrouter' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-white/70">
                Step 2: Filter by AI Model Vendor
              </label>
              {isLoadingModels && (
                <span className="text-[11px] text-blue-400 flex items-center gap-1">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Fetching 400+ OpenRouter models...
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-black/40 border border-white/10">
              {availableSubProviders.map((vendor) => {
                const isSelected = subProvider === vendor;
                const label =
                  vendor === 'all'
                    ? `All Vendors (${fetchedOpenRouterModels.length})`
                    : vendor === 'free'
                    ? '⚡ Free Models'
                    : vendor.charAt(0).toUpperCase() + vendor.slice(1);
                return (
                  <button
                    key={vendor}
                    type="button"
                    onClick={() => setSubProvider(vendor)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm'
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
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-white/70">
              Step 3: Select Model ({filteredModels.length} models found)
            </label>
            <span className="text-[10px] text-white/40 font-mono">
              Total available: {availableModels.length}
            </span>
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
              placeholder="Search model by name or ID (e.g. claude-3.5, deepseek-r1, llama-3.3, gpt-4o)..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-white/30 focus:outline-none focus:border-blue-500 transition font-mono"
            />
          </div>

          {/* Model Selection Dropdown */}
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            size={Math.min(Math.max(filteredModels.length, 3), 8)}
            className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition font-mono space-y-1 overflow-y-auto"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id} className="py-1 px-2 rounded hover:bg-blue-600/30">
                {m.name} {m.contextWindow ? `[${m.contextWindow}]` : ''}
              </option>
            ))}
          </select>
          
          <div className="p-2 rounded-lg bg-black/40 border border-white/10 text-[11px] font-mono flex items-center justify-between">
            <span className="text-white/40">Active Model ID:</span>
            <span className="text-blue-400 font-semibold truncate ml-2">{selectedModel}</span>
          </div>
        </div>

        {/* ── API Key Input ────────────────────────────────────────────────────── */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-white/70">
            API Key Secret {isConnected && <span className="text-white/40 font-normal">(Leave blank to keep existing key)</span>}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isConnected ? '•••••••••••••••• (Key Attached)' : 'Paste API Key secret'}
            className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-blue-500 transition"
          />
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {saved && (
          <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Provider and model selection updated.
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3 px-4 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition shadow-md"
        >
          {isConnected ? 'Save Model Preference' : 'Save & Attach API Key'}
        </button>
      </form>
    </div>
  );
}
