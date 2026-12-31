'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { fetchProviderModels } from '@/lib/ai/models-fetcher';
import { retrieveAiKey } from '@/lib/security/key-store';
import { UiError } from '@/lib/errors/ui-errors';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';
import { ModelListSkeleton } from '@/components/ui/SkeletonLoader';
import { ErrorState } from '@/components/ui/ErrorState';
import { FreeModelNotice, isFreeModelId } from '@/components/ui/FreeModelNotice';

interface ModelSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentModel: string;
  currentProvider: string;
  onSelectModel: (modelId: string, provider: string) => void;
}

const PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'gemini', label: 'Gemini' },
];

export function ModelSwitcherModal({ isOpen, onClose, currentModel, currentProvider, onSelectModel }: ModelSwitcherModalProps) {
  const [provider, setProvider] = useState<string>(currentProvider || 'openrouter');
  const [liveModels, setLiveModels] = useState<AiModelOption[]>(() => PROVIDER_MODELS_MAP[provider] || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const [source, setSource] = useState<'live' | 'static' | 'none'>('live');
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('all');
  const [reloadToken, setReloadToken] = useState(0);

  // Only the connected provider has a saved key (single key slot). Other providers cannot run until connected.
  const hasKeyForProvider = provider === currentProvider;

  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const key = hasKeyForProvider ? retrieveAiKey() || undefined : undefined;
      const result = await fetchProviderModels(provider, key, reloadToken > 0);
      if (isCancelled) return;
      setError(result.error ?? null);
      setSource(result.source);
      setLiveModels(result.models);
      setLoading(false);
    }

    void load();
    return () => {
      isCancelled = true;
    };
  }, [isOpen, provider, reloadToken, hasKeyForProvider]);

  const filteredModels = useMemo(() => {
    return liveModels.filter((m) => {
      if (subFilter !== 'all') {
        if (subFilter === 'free') {
          if (!isFreeModelId(m.id, m.isFree)) return false;
        } else {
          const vendor = m.id.split('/')[0]?.toLowerCase();
          if (vendor !== subFilter) return false;
        }
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
    });
  }, [liveModels, subFilter, search]);

  if (!isOpen) return null;

  const categories = provider === 'openrouter' ? ['all', 'free', 'anthropic', 'openai', 'deepseek', 'meta-llama', 'google', 'qwen'] : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans" role="dialog" aria-modal="true" aria-labelledby="model-switcher-title">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[#070724] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-white z-10">
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 id="model-switcher-title" className="text-sm font-bold font-mono uppercase tracking-wider text-white">
                Switch AI model
              </h2>
              {source === 'live' && !error && <ShimmerBadge text="LIVE" variant="together" />}
            </div>
            <p className="text-[11px] text-white/50 mt-0.5">Conversation history is kept when you switch.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model switcher"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Provider">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={provider === p.id}
              onClick={() => {
                setProvider(p.id);
                setSubFilter('all');
                setSearch('');
              }}
              className={`min-h-[36px] px-3 py-1 rounded font-mono text-[10px] uppercase tracking-wider font-semibold whitespace-nowrap transition ${
                provider === p.id ? 'bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white' : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              {p.label}
              {p.id === currentProvider && <span className="ml-1.5 text-[#c8f6f9]">•</span>}
            </button>
          ))}
        </div>

        <div className="p-3 border-b border-white/10 space-y-2">
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px] font-mono uppercase" role="group" aria-label="Filter by vendor">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={subFilter === c}
                  onClick={() => setSubFilter(c)}
                  className={`min-h-[32px] px-2.5 py-1 rounded border whitespace-nowrap transition ${
                    subFilter === c ? 'border-[#c8f6f9] text-[#c8f6f9] bg-[#c8f6f9]/10 font-bold' : 'border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  {c === 'free' ? 'Free models' : c}
                </button>
              ))}
            </div>
          )}

          <input
            type="search"
            aria-label="Search models"
            placeholder="Search by name or ID (e.g. claude, llama, r1)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={!hasKeyForProvider && !liveModels.length}
            className="w-full min-h-[40px] px-3 py-1.5 bg-[#010120] border border-white/10 rounded text-xs text-white placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f6f9] transition disabled:opacity-50"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2" data-lenis-prevent>
          {!hasKeyForProvider && (
            <div className="p-3 rounded border border-amber-500/25 bg-amber-500/10 text-[11px] text-amber-200 space-y-1">
              <p className="font-semibold">No key saved for {PROVIDERS.find((p) => p.id === provider)?.label}.</p>
              <p>Connect a key for this provider in Settings before switching. Models are shown for reference only.</p>
            </div>
          )}

          {error && (
            <ErrorState title={error.title} message={error.message} remedy={error.remedy} actionLabel="RETRY" onRetry={() => setReloadToken((n) => n + 1)} className="!p-4" />
          )}

          {(subFilter === 'free' || isFreeModelId(currentModel)) && provider === 'openrouter' && <FreeModelNotice />}

          {!error && source === 'static' && !loading && (
            <p role="status" className="text-[11px] text-amber-300 p-2 rounded bg-amber-500/10 border border-amber-500/20">
              Built-in list. Not verified with your key.
            </p>
          )}

          {loading && liveModels.length === 0 ? (
            <div className="rounded border border-white/10 bg-[#010120]">
              <ModelListSkeleton rows={5} />
            </div>
          ) : filteredModels.length === 0 ? (
            !error && (
              <div className="p-6 text-center text-xs text-white/50 font-mono space-y-2">
                <p>{liveModels.length === 0 ? 'No models are available for this provider.' : 'No models match your search.'}</p>
                {(search || subFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSubFilter('all');
                    }}
                    className="min-h-[36px] px-3 rounded border border-white/15 text-[11px] uppercase tracking-wider text-[#c8f6f9] hover:bg-white/5"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )
          ) : (
            filteredModels.map((m) => {
              const isSelected = m.id === currentModel && provider === currentProvider;
              const isFree = isFreeModelId(m.id, m.isFree);
              const selectable = hasKeyForProvider;

              return (
                <button
                  type="button"
                  key={m.id}
                  disabled={!selectable}
                  onClick={() => {
                    onSelectModel(m.id, provider);
                    onClose();
                  }}
                  className={`w-full text-left p-3 min-h-[56px] rounded border transition flex items-center justify-between gap-3 group disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected ? 'border-[#c8f6f9] bg-[#010120] shadow-md shadow-[#c8f6f9]/10' : 'border-white/10 bg-[#010120]/40 hover:bg-[#010120] hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-white group-hover:text-[#c8f6f9] transition truncate">{m.name}</span>
                      {isFree && <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[9px] font-bold tracking-wider">FREE</span>}
                      {m.recommended && <span className="px-1.5 py-0.5 rounded bg-[#ef2cc1]/20 text-[#ef2cc1] font-mono text-[9px] font-bold tracking-wider">RECOMMENDED</span>}
                      {m.unverified && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[9px] font-bold tracking-wider">UNVERIFIED</span>}
                    </div>
                    <p className="text-[10px] font-mono text-white/45 truncate mt-0.5">
                      {m.id} {m.contextWindow ? `• ${m.contextWindow}` : ''}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="px-2 py-0.5 rounded bg-[#c8f6f9] text-[#010120] font-mono text-[10px] font-bold uppercase tracking-wider">Active</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/60 font-mono text-[10px] uppercase tracking-wider">
                        {selectable ? 'Select' : 'Locked'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-white/45">
          <span>{filteredModels.length} models</span>
          <span>{hasKeyForProvider ? 'Tap a model to switch' : 'Connect a key to switch'}</span>
        </div>
      </div>
    </div>
  );
}
