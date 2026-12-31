'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { DEFAULT_CLIENT_OPENROUTER_MODEL } from '@/lib/ai/defaults';
import { retrieveAiKey } from '@/lib/security/key-store';
import { fetchProviderModels, validateProviderKey, fetchModelChecks, checkModels, ModelCheck } from '@/lib/ai/models-fetcher';
import { UiError } from '@/lib/errors/ui-errors';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';
import { ModelListSkeleton } from '@/components/ui/SkeletonLoader';
import { ErrorState } from '@/components/ui/ErrorState';
import { FreeModelNotice, isFreeModelId } from '@/components/ui/FreeModelNotice';

const PROVIDER_LABELS: Record<string, string> = {
  openrouter: 'OpenRouter (many models, includes free tier)',
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  gemini: 'Google Gemini',
};

export function AiProviderSettingsPanel() {
  const { user, connectAiKey } = useAuth();

  const [provider, setProvider] = useState(user?.aiProvider || 'openrouter');
  const [subProvider, setSubProvider] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState(user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL);
  const [searchFilter, setSearchFilter] = useState('');

  const [liveModels, setLiveModels] = useState<AiModelOption[]>(() => PROVIDER_MODELS_MAP[provider] || []);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelsSource, setModelsSource] = useState<'live' | 'static' | 'none'>('live');
  const [modelsError, setModelsError] = useState<UiError | null>(null);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);

  const [checks, setChecks] = useState<Record<string, ModelCheck>>({});
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<UiError | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const isConnected = Boolean(user?.aiKeyConnected);
  const savedProvider = user?.aiProvider || '';
  // The stored key belongs to the provider it was saved under. Never send it to another provider.
  const savedKeyMatchesProvider = isConnected && savedProvider === provider;
  const isMissingKey = savedKeyMatchesProvider && !retrieveAiKey();
  const providerLabel = PROVIDER_LABELS[provider] || provider;

  const loadModels = useCallback(
    async (prov: string, force: boolean = false) => {
      setIsLoadingModels(true);
      setModelsError(null);
      const typed = apiKey.trim();
      const storedForThisProvider = isConnected && savedProvider === prov ? retrieveAiKey() : null;
      const activeKey = typed || storedForThisProvider || undefined;

      const result = await fetchProviderModels(prov, activeKey, force);
      setModelsError(result.error ?? null);
      setModelsSource(result.source);

      if (result.models.length > 0) {
        setLiveModels(result.models);
        if (result.source === 'live') {
          setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        }
        if (!result.models.some((m) => m.id === selectedModel)) {
          setSelectedModel(result.models[0].id);
        }
      } else {
        setLiveModels([]);
      }
      setIsLoadingModels(false);
    },
    [apiKey, selectedModel, isConnected, savedProvider]
  );

  useEffect(() => {
    void loadModels(provider);
    // Reload only when the provider changes; key edits are validated on save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  // Stored check results for the saved key. Only for the provider that key belongs to. No provider calls.
  useEffect(() => {
    const key = provider === user?.aiProvider ? retrieveAiKey() : null;
    if (!key) {
      setChecks({});
      return;
    }
    fetchModelChecks(provider, key).then((list) => setChecks(Object.fromEntries(list.map((c) => [c.model, c]))));
  }, [provider, user?.aiProvider]);

  // Pick a model: if it has never been checked with the saved key, run one test now.
  const pickModel = async (id: string) => {
    setSelectedModel(id);
    setCheckMsg(null);
    const key = provider === user?.aiProvider ? retrieveAiKey() : null;
    if (!key || checks[id]) return;
    setCheckMsg('Testing this model with your key...');
    const { results, error } = await checkModels(provider, key, [id]);
    const r = results.find((x) => x.model === id);
    if (r) setChecks((prev) => ({ ...prev, [id]: r }));
    setCheckMsg(error ?? (r?.status === 'ok' ? 'This model works with your key.' : r?.reason ?? null));
  };

  const availableSubProviders = useMemo(() => {
    if (provider !== 'openrouter') return [];
    const vendorSet = new Set<string>();
    liveModels.forEach((m) => {
      if (isFreeModelId(m.id, m.isFree)) vendorSet.add('free');
      const vendor = m.id.split('/')[0];
      if (vendor && m.id.includes('/')) vendorSet.add(vendor.toLowerCase());
    });
    const priorityOrder = ['all', 'free', 'anthropic', 'openai', 'google', 'meta-llama', 'deepseek', 'mistralai', 'qwen', 'cohere'];
    const extraVendors = Array.from(vendorSet).filter((v) => !priorityOrder.includes(v)).sort();
    return [...priorityOrder.filter((v) => v === 'all' || vendorSet.has(v)), ...extraVendors];
  }, [provider, liveModels]);

  const filteredModels = useMemo(() => {
    return liveModels.filter((m) => {
      if (provider === 'openrouter' && subProvider !== 'all') {
        if (subProvider === 'free') {
          if (!isFreeModelId(m.id, m.isFree)) return false;
        } else {
          const vendor = m.id.split('/')[0]?.toLowerCase();
          if (vendor !== subProvider) return false;
        }
      }
      if (!searchFilter.trim()) return true;
      const q = searchFilter.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || (m.category ?? '').toLowerCase().includes(q);
    });
  }, [liveModels, provider, subProvider, searchFilter]);

  const selectedIsFree = isFreeModelId(selectedModel, liveModels.find((m) => m.id === selectedModel)?.isFree);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveError(null);

    const typed = apiKey.trim();
    const storedKey = savedKeyMatchesProvider ? retrieveAiKey() || '' : '';
    const keyToUse = typed || storedKey;

    if (!keyToUse) {
      setFormError(`Enter an ${providerLabel} API key to continue. Keys are never shown again after saving.`);
      return;
    }

    // Test the key against the real provider before saving it.
    setIsChecking(true);
    const problem = await validateProviderKey(provider, keyToUse);
    setIsChecking(false);
    if (problem) {
      setSaveError(problem);
      return;
    }

    if (checks[selectedModel] && checks[selectedModel].status !== 'ok') {
      setFormError(`${selectedModel} is not available for your key: ${checks[selectedModel].reason} Pick a model marked as working.`);
      return;
    }
    connectAiKey(provider, keyToUse, selectedModel);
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
            <h3 className="text-sm font-bold tracking-tight text-white uppercase font-mono">AI provider and model</h3>
            {modelsSource === 'live' && !modelsError && <ShimmerBadge text="LIVE" variant="together" />}
          </div>
          <p className="text-xs text-white/50 mt-0.5">
            {isConnected
              ? `Active: ${PROVIDER_LABELS[savedProvider] || savedProvider || 'OpenRouter'} · ${user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL}`
              : 'Bring your own key. Agent runs use only your key. It is tested before it is saved.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadModels(provider, true)}
            disabled={isLoadingModels}
            className="min-h-[36px] px-2.5 py-1 rounded bg-[#010120] hover:bg-white/5 border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/70 hover:text-white transition flex items-center gap-1.5 disabled:opacity-40"
            title="Fetch the latest model list from the provider"
          >
            <svg className={`w-3 h-3 ${isLoadingModels ? 'animate-spin text-[#c8f6f9]' : 'text-white/50'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isLoadingModels ? 'Syncing…' : 'Sync models'}</span>
          </button>

          <span
            className={`px-2.5 py-1 rounded text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 ${
              isMissingKey
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : savedKeyMatchesProvider
                ? 'bg-[#c8f6f9]/10 text-[#c8f6f9] border border-[#c8f6f9]/25'
                : 'bg-white/5 text-white/40 border border-white/10'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isMissingKey ? 'bg-amber-400' : savedKeyMatchesProvider ? 'bg-[#c8f6f9]' : 'bg-white/30'}`} />
            {isMissingKey ? 'Re-enter key' : savedKeyMatchesProvider ? 'Key attached' : 'No key for this provider'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {isMissingKey && (
          <div role="alert" className="flex items-start gap-3 p-3 rounded bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 font-mono">
            <span>
              Your saved key could not be found on this device. Re-enter your <strong>{providerLabel}</strong> key to run the agent.
            </span>
          </div>
        )}

        {/* Step 1: provider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-provider" className="block text-xs font-mono uppercase tracking-wider text-white/70">
              Step 1: Provider
            </label>
            {!isLoadingModels && liveModels.length > 0 && (
              <span className="text-[10px] font-mono text-white/50">{liveModels.length} models</span>
            )}
          </div>
          <select
            id="ai-provider"
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSubProvider('all');
              setSearchFilter('');
              setSaveError(null);
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded bg-[#010120] border border-white/10 text-xs text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ef2cc1] transition font-mono"
          >
            {Object.entries(PROVIDER_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Step 2: vendor filter (OpenRouter only) */}
        {provider === 'openrouter' && availableSubProviders.length > 1 && (
          <div className="space-y-1.5">
            <label className="block text-white/70 uppercase tracking-wider text-[11px] font-mono">Step 2: Filter by vendor</label>
            <div className="flex flex-wrap gap-1.5 p-2 rounded bg-[#010120] border border-white/10 font-mono" role="group" aria-label="Filter models by vendor">
              {availableSubProviders.map((vendor) => {
                const isSelected = subProvider === vendor;
                const label = vendor === 'all' ? `ALL (${liveModels.length})` : vendor === 'free' ? 'FREE' : vendor.toUpperCase();
                return (
                  <button
                    key={vendor}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSubProvider(vendor)}
                    className={`min-h-[32px] px-2.5 py-1 rounded text-[10px] font-semibold tracking-wider transition ${
                      isSelected ? 'bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white shadow-sm' : 'bg-white/5 hover:bg-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: model */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <label htmlFor="ai-search" className="block text-white/70 uppercase tracking-wider text-[11px]">
              Step 3: Model
            </label>
            {lastSyncedTime && modelsSource === 'live' && <span className="text-[10px] text-white/40">Synced {lastSyncedTime}</span>}
          </div>

          {modelsError && (
            <ErrorState
              title={modelsError.title}
              message={modelsError.message}
              remedy={modelsError.remedy}
              actionLabel="RETRY"
              onRetry={() => loadModels(provider, true)}
              className="!p-4"
            />
          )}

          {!modelsError && modelsSource === 'static' && (
            <p role="status" className="text-[11px] text-amber-300 font-mono p-2.5 rounded bg-amber-500/10 border border-amber-500/20">
              Showing a built-in list. These models are not verified with your key, so check the provider before relying on one.
            </p>
          )}

          {isLoadingModels && liveModels.length === 0 ? (
            <div className="rounded border border-white/10 bg-[#010120]">
              <ModelListSkeleton rows={4} />
            </div>
          ) : (
            <>
              <div className="relative">
                <input
                  id="ai-search"
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search models (e.g. claude, llama, gpt-4o)"
                  className="w-full min-h-[44px] pl-3 pr-3 py-2 rounded bg-[#010120] border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ef2cc1] transition font-mono"
                />
              </div>

              {filteredModels.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-white/15 bg-[#010120]/60 text-center space-y-2">
                  <p className="text-xs text-white/60 font-mono">
                    {liveModels.length === 0 ? 'No models are available for this provider yet.' : 'No models match these filters.'}
                  </p>
                  {(searchFilter || subProvider !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFilter('');
                        setSubProvider('all');
                      }}
                      className="min-h-[36px] px-3 rounded border border-white/15 text-[11px] font-mono uppercase tracking-wider text-[#c8f6f9] hover:bg-white/5"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <select
                  aria-label="Select model"
                  value={selectedModel}
                  onChange={(e) => void pickModel(e.target.value)}
                  size={Math.min(Math.max(filteredModels.length, 3), 8)}
                  className="w-full px-3 py-2 rounded bg-[#010120] border border-white/10 text-xs text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ef2cc1] transition font-mono"
                >
                  {filteredModels.map((m) => (
                    <option key={m.id} value={m.id} className="py-1 px-2">
                      {m.name} {m.contextWindow ? `[${m.contextWindow}]` : ''}
                      {checks[m.id]?.status === 'ok' ? ' � works' : checks[m.id] ? ' � unavailable' : ''}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {checkMsg && (
            <p role="status" className="text-[12px] font-mono text-[#c8f6f9]">{checkMsg}</p>
          )}

          {selectedIsFree && <FreeModelNotice />}

          <div className="p-2.5 rounded bg-[#010120] border border-white/10 text-[11px] font-mono flex items-center justify-between gap-2">
            <span className="text-white/50 uppercase tracking-wider shrink-0">Selected</span>
            <span className="text-[#c8f6f9] font-semibold truncate">{selectedModel}</span>
          </div>
        </div>

        {/* API key */}
        <div className="space-y-1.5 font-mono">
          <label htmlFor="ai-key" className="block text-xs uppercase tracking-wider text-white/70">
            {providerLabel} API key{' '}
            {savedKeyMatchesProvider && <span className="text-white/50 normal-case">(leave blank to keep the saved key)</span>}
          </label>
          <input
            id="ai-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={savedKeyMatchesProvider ? 'Key attached. Paste a new one to replace it.' : 'Paste your API key'}
            aria-describedby="ai-key-help"
            className="w-full min-h-[44px] px-4 py-2.5 rounded bg-[#010120] border border-white/10 text-xs text-white font-mono placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ef2cc1] transition"
          />
          <p id="ai-key-help" className="text-[11px] text-white/45 font-sans">
            Stored encrypted. Never shown again after saving. Only sent to {providerLabel}.
          </p>
        </div>

        {saveError && (
          <ErrorState title={saveError.title} message={saveError.message} remedy={saveError.remedy} className="!p-4" />
        )}
        {formError && (
          <p role="alert" className="text-xs text-rose-400 font-mono">
            {formError}
          </p>
        )}

        {saved && (
          <p role="status" className="text-xs text-[#c8f6f9] font-mono uppercase tracking-wider">
            Key checked and saved. Provider and model updated.
          </p>
        )}

        <button
          type="submit"
          disabled={isChecking}
          className="w-full min-h-[44px] py-3 px-4 rounded text-xs font-mono uppercase tracking-wider font-semibold bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 disabled:opacity-60 text-white transition shadow-md shadow-[#ef2cc1]/20 active:scale-[0.99]"
        >
          {isChecking ? 'Checking key with provider…' : savedKeyMatchesProvider && !apiKey.trim() ? 'Save model' : 'Test and save key'}
        </button>
      </form>
    </div>
  );
}
