'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { fetchLiveProviderModels } from '@/lib/ai/models-fetcher';
import { retrieveAiKey } from '@/lib/security/key-store';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';

interface ModelSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentModel: string;
  currentProvider: string;
  onSelectModel: (modelId: string, provider: string) => void;
}

export function ModelSwitcherModal({
  isOpen,
  onClose,
  currentModel,
  currentProvider,
  onSelectModel,
}: ModelSwitcherModalProps) {
  const [provider, setProvider] = useState<string>(currentProvider || 'openrouter');
  const [liveModels, setLiveModels] = useState<AiModelOption[]>(
    () => PROVIDER_MODELS_MAP[currentProvider] || PROVIDER_MODELS_MAP.openrouter || []
  );
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('all');

  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;

    async function load() {
      setLoading(true);
      try {
        const key = retrieveAiKey() || undefined;
        const models = await fetchLiveProviderModels(provider, key, false);
        if (!isCancelled && models && models.length > 0) {
          setLiveModels(models);
        }
      } catch (err) {
        console.warn('Live models fetch error:', err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      isCancelled = true;
    };
  }, [isOpen, provider]);

  const categories = useMemo(() => {
    if (provider !== 'openrouter') {
      return ['all'];
    }
    return ['all', 'free', 'anthropic', 'openai', 'deepseek', 'meta-llama', 'google', 'mistralai'];
  }, [provider]);

  const filteredModels = useMemo(() => {
    return liveModels.filter((m) => {
      if (subFilter !== 'all') {
        if (subFilter === 'free') {
          if (!m.isFree && !m.id.endsWith(':free')) return false;
        } else {
          const vendor = m.id.split('/')[0]?.toLowerCase();
          if (vendor !== subFilter) return false;
        }
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.category && m.category.toLowerCase().includes(q))
      );
    });
  }, [liveModels, subFilter, search]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-[#070724] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-white z-10">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-white">
                SWITCH AI MODEL
              </h2>
              <ShimmerBadge text="REAL-TIME SYNC" variant="together" />
            </div>
            <p className="text-[11px] text-white/50 mt-0.5">
              Switch seamlessly — existing conversation history is preserved
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Provider Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'openrouter', label: 'OpenRouter (BYOK / Free)' },
            { id: 'anthropic', label: 'Anthropic' },
            { id: 'openai', label: 'OpenAI' },
            { id: 'gemini', label: 'Google Gemini' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setProvider(p.id);
                setSubFilter('all');
              }}
              className={`px-3 py-1 rounded font-mono text-[10px] uppercase tracking-wider font-semibold whitespace-nowrap transition ${
                provider === p.id
                  ? 'bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white'
                  : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Filter categories & Search */}
        <div className="p-3 border-b border-white/10 space-y-2">
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px] font-mono uppercase">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setSubFilter(c)}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap transition ${
                    subFilter === c
                      ? 'border-[#c8f6f9] text-[#c8f6f9] bg-[#c8f6f9]/10 font-bold'
                      : 'border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  {c === 'free' ? '⚡ FREE MODELS' : c}
                </button>
              ))}
            </div>
          )}

          <div className="relative">
            <input
              type="text"
              placeholder="Search model by name or ID (e.g. claude, llama, r1)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[#010120] border border-white/10 rounded text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#c8f6f9]/50 transition"
            />
            <svg
              className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-2.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Models List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2" data-lenis-prevent>
          {loading ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-5 h-5 border-2 border-[#c8f6f9] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-white/50 font-mono">Fetching real-time models from {provider}...</p>
            </div>
          ) : filteredModels.length === 0 ? (
            <div className="p-8 text-center text-xs text-white/40 font-mono">
              No models match your search.
            </div>
          ) : (
            filteredModels.map((m) => {
              const isSelected = m.id === currentModel;
              const isFree = m.isFree || m.id.endsWith(':free');

              return (
                <div
                  key={m.id}
                  onClick={() => {
                    onSelectModel(m.id, provider);
                    onClose();
                  }}
                  className={`p-3 rounded border transition cursor-pointer flex items-center justify-between gap-3 group ${
                    isSelected
                      ? 'border-[#c8f6f9] bg-[#010120] shadow-md shadow-[#c8f6f9]/10'
                      : 'border-white/10 bg-[#010120]/40 hover:bg-[#010120] hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-white group-hover:text-[#c8f6f9] transition truncate">
                        {m.name}
                      </span>
                      {isFree && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[9px] font-bold tracking-wider">
                          FREE
                        </span>
                      )}
                      {m.recommended && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ef2cc1]/20 text-[#ef2cc1] font-mono text-[9px] font-bold tracking-wider">
                          RECOMMENDED
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-white/40 truncate mt-0.5">
                      {m.id} {m.contextWindow ? `• ${m.contextWindow}` : ''}
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center">
                    {isSelected ? (
                      <span className="px-2 py-0.5 rounded bg-[#c8f6f9] text-[#010120] font-mono text-[10px] font-bold uppercase tracking-wider">
                        ACTIVE
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/60 font-mono text-[10px] uppercase tracking-wider group-hover:border-white/30 group-hover:text-white transition">
                        SELECT
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-white/40">
          <span>{filteredModels.length} models available</span>
          <span>Click any model to switch</span>
        </div>
      </div>
    </div>
  );
}
