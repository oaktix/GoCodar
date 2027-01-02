'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { sanitizeModel } from '@/lib/ai/defaults';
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
  const [selectedModel, setSelectedModel] = useState(sanitizeModel(provider, user?.aiModel));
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
    <div className="rounded-lg bg-card border border-hairline p-5 space-y-5 text-ink font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-hairline">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">AI provider and model</h3>
            {modelsSource === 'live' && !modelsError && <ShimmerBadge text="Live" variant="together" />}
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            {isConnected
              ? `Active: ${PROVIDER_LABELS[savedProvider] || savedProvider || 'OpenRouter'} · ${sanitizeModel(savedProvider, user?.aiModel)}`
              : 'Bring your own key. Agent runs use only your key. It is tested before it is saved.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadModels(provider, true)}
            disabled={isLoadingModels}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-parchment text-ink hover:text-action text-xs transition flex items-center gap-1.5 disabled:opacity-40"
            title="Fetch the latest model list from the provider"
          >
            <svg className={`w-3 h-3 ${isLoadingModels ? 'animate-spin text-action' : 'text-ink-muted'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isLoadingModels ? 'Syncing…' : 'Sync models'}</span>
          </button>

          <span
            className={`px-2.5 py-0.5 rounded-full text-xs flex items-center gap-1.5 ${
              isMissingKey
                ? 'text-ink bg-parchment'
                : savedKeyMatchesProvider
                ? 'text-success bg-success/10'
                : 'text-ink-muted bg-parchment'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isMissingKey ? 'bg-ink' : savedKeyMatchesProvider ? 'bg-success' : 'bg-ink-muted'}`} />
            {isMissingKey ? 'Re-enter key' : savedKeyMatchesProvider ? 'Key attached' : 'No key for this provider'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {isMissingKey && (
          <div role="alert" className="flex items-start gap-3 p-3 rounded-sm bg-parchment border border-hairline text-xs text-ink">
            <span>
              Your saved key could not be found on this device. Re-enter your <strong className="font-semibold">{providerLabel}</strong> key to run the agent.
            </span>
          </div>
        )}

        {/* Step 1: provider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-provider" className="block text-xs font-semibold text-ink">
              Step 1: Provider
            </label>
            {!isLoadingModels && liveModels.length > 0 && (
              <span className="text-xs text-ink-muted">{liveModels.length} models</span>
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
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-parchment border border-hairline text-xs text-ink focus:outline-none transition"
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
            <label className="block text-xs font-semibold text-ink">Step 2: Filter by vendor</label>
            <div className="flex flex-wrap gap-1.5 p-2 rounded-sm bg-parchment" role="group" aria-label="Filter models by vendor">
              {availableSubProviders.map((vendor) => {
                const isSelected = subProvider === vendor;
                const label = vendor === 'all' ? `All (${liveModels.length})` : vendor === 'free' ? 'Free' : vendor;
                return (
                  <button
                    key={vendor}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSubProvider(vendor)}
                    className={`min-h-[32px] px-3 py-1 rounded-full text-xs transition ${
                      isSelected ? 'bg-action text-on-action' : 'bg-card text-ink-muted hover:text-ink'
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
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="ai-search" className="block font-semibold text-ink">
              Step 3: Model
            </label>
            {lastSyncedTime && modelsSource === 'live' && <span className="text-xs text-ink-muted">Synced {lastSyncedTime}</span>}
          </div>

          {modelsError && (
            <ErrorState
              title={modelsError.title}
              message={modelsError.message}
              remedy={modelsError.remedy}
              actionLabel="Retry"
              onRetry={() => loadModels(provider, true)}
              className="!p-4"
            />
          )}

          {!modelsError && modelsSource === 'static' && (
            <p role="status" className="text-xs text-ink-soft p-2.5 rounded-sm bg-parchment">
              Showing a built-in list. These models are not verified with your key, so check the provider before relying on one.
            </p>
          )}

          {isLoadingModels && liveModels.length === 0 ? (
            <div className="rounded-sm border border-hairline bg-parchment">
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
                  className="w-full min-h-[44px] pl-4 pr-4 py-2 rounded-full bg-parchment border border-hairline text-xs text-ink placeholder:text-ink-muted focus:outline-none transition font-mono"
                />
              </div>

              {filteredModels.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-hairline bg-parchment text-center space-y-2">
                  <p className="text-xs text-ink-muted">
                    {liveModels.length === 0 ? 'No models are available for this provider yet.' : 'No models match these filters.'}
                  </p>
                  {(searchFilter || subProvider !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFilter('');
                        setSubProvider('all');
                      }}
                      className="inline-flex items-center justify-center min-h-[36px] rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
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
                  className="w-full px-3 py-2 rounded-sm bg-parchment border border-hairline text-xs text-ink focus:outline-none transition font-mono"
                >
                  {filteredModels.map((m) => (
                    <option key={m.id} value={m.id} className="py-1 px-2">
                      {m.name} {m.contextWindow ? `[${m.contextWindow}]` : ''}
                      {checks[m.id]?.status === 'ok' ? ' ? works' : checks[m.id] ? ' ? unavailable' : ''}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {checkMsg && (
            <p role="status" className="text-xs text-action">{checkMsg}</p>
          )}

          {selectedIsFree && <FreeModelNotice />}

          <div className="p-2.5 rounded-sm bg-parchment text-xs flex items-center justify-between gap-2">
            <span className="text-ink-muted shrink-0">Selected</span>
            <span className="text-action font-semibold font-mono truncate">{selectedModel}</span>
          </div>
        </div>

        {/* API key */}
        <div className="space-y-1.5">
          <label htmlFor="ai-key" className="block text-xs font-semibold text-ink">
            {providerLabel} API key{' '}
            {savedKeyMatchesProvider && <span className="font-normal text-ink-muted">(leave blank to keep the saved key)</span>}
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
            className="w-full min-h-[44px] px-4 py-2.5 rounded-sm bg-parchment border border-hairline text-xs text-ink font-mono placeholder:text-ink-muted focus:outline-none transition"
          />
          <p id="ai-key-help" className="text-xs text-ink-muted">
            Stored encrypted. Never shown again after saving. Only sent to {providerLabel}.
          </p>
        </div>

        {saveError && (
          <ErrorState title={saveError.title} message={saveError.message} remedy={saveError.remedy} className="!p-4" />
        )}
        {formError && (
          <p role="alert" className="text-xs text-danger">
            {formError}
          </p>
        )}

        {saved && (
          <p role="status" className="text-xs text-success">
            Key checked and saved. Provider and model updated.
          </p>
        )}

        <button
          type="submit"
          disabled={isChecking}
          className="w-full inline-flex items-center justify-center min-h-[44px] rounded-full bg-action hover:bg-action-focus disabled:opacity-60 text-on-action px-[22px] py-[11px] font-normal text-xs transition"
        >
          {isChecking ? 'Checking key with provider…' : savedKeyMatchesProvider && !apiKey.trim() ? 'Save model' : 'Test and save key'}
        </button>
      </form>
    </div>
  );
}
