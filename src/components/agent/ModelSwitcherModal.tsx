'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AiModelOption, PROVIDER_MODELS_MAP } from '@/lib/ai/models';
import { fetchProviderModels, fetchModelChecks, checkModels, ModelCheck } from '@/lib/ai/models-fetcher';
import { retrieveAiKey } from '@/lib/security/key-store';
import { UiError } from '@/lib/errors/ui-errors';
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

const CHIP_BASE = 'rounded-full text-xs px-2.5 py-0.5 font-semibold';
const GHOST_BUTTON =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal';

/**
 * Model picker. Opening it loads the list and the saved check results (no provider calls).
 * Provider calls happen only when the user asks: "Check visible" or tapping an unchecked model.
 * A model is selectable only after it has worked with the user's key.
 */
export function ModelSwitcherModal({ isOpen, onClose, currentModel, currentProvider, onSelectModel }: ModelSwitcherModalProps) {
  const [provider, setProvider] = useState<string>(currentProvider || 'openrouter');
  const [liveModels, setLiveModels] = useState<AiModelOption[]>(() => PROVIDER_MODELS_MAP[provider] || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const [source, setSource] = useState<'live' | 'static' | 'none'>('live');
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('all');
  const [worksOnly, setWorksOnly] = useState(false);
  const [checks, setChecks] = useState<Record<string, ModelCheck>>({});
  const [checkingIds, setCheckingIds] = useState<Set<string>>(new Set());
  const [checkNotice, setCheckNotice] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Only the connected provider has a saved key (one key slot). Other providers cannot run until connected.
  const hasKeyForProvider = provider === currentProvider;

  // Opening or switching provider: load the list and stored checks. No provider calls for checks.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setCheckNotice(null);
      const key = hasKeyForProvider ? retrieveAiKey() || undefined : undefined;
      const result = await fetchProviderModels(provider, key, reloadToken > 0);
      if (cancelled) return;
      setError(result.error ?? null);
      setSource(result.source);
      setLiveModels(result.models);
      if (key) {
        const stored = await fetchModelChecks(provider, key);
        if (!cancelled) setChecks(Object.fromEntries(stored.map((c) => [c.model, c])));
      } else {
        setChecks({});
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, provider, reloadToken, hasKeyForProvider]);

  const runChecks = useCallback(
    async (ids: string[]): Promise<ModelCheck[]> => {
      const key = retrieveAiKey();
      if (!key || ids.length === 0) return [];
      setCheckingIds((prev) => new Set([...prev, ...ids]));
      setCheckNotice(null);
      const { results, error: checkError } = await checkModels(provider, key, ids);
      setChecks((prev) => {
        const next = { ...prev };
        for (const r of results) next[r.model] = r;
        return next;
      });
      setCheckingIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      if (checkError) setCheckNotice(checkError);
      return results;
    },
    [provider]
  );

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
      if (worksOnly && checks[m.id]?.status !== 'ok') return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
    });
  }, [liveModels, subFilter, search, worksOnly, checks]);

  if (!isOpen) return null;

  const categories = provider === 'openrouter' ? ['all', 'free', 'anthropic', 'openai', 'google', 'deepseek', 'qwen', 'x-ai', 'mistralai'] : [];
  const worksCount = Object.values(checks).filter((c) => c.status === 'ok').length;
  const uncheckedVisible = filteredModels.filter((m) => !checks[m.id]).slice(0, 12).map((m) => m.id);

  const handleSelect = (m: AiModelOption) => {
    onSelectModel(m.id, provider);
    onClose();
  };

  // Tap on a model that has not been checked: run one test, then select it only if it works.
  const handleTap = async (m: AiModelOption) => {
    if (!hasKeyForProvider || checkingIds.has(m.id)) return;
    if (checks[m.id]?.status === 'ok') return handleSelect(m);
    if (checks[m.id]) return; // already known to fail; the reason is shown on the row
    const results = await runChecks([m.id]);
    const r = results.find((x) => x.model === m.id);
    if (r?.status === 'ok') handleSelect(m);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans" role="dialog" aria-modal="true" aria-labelledby="model-switcher-title">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />

      <div className="relative w-full sm:max-w-lg bg-card border-t sm:border border-hairline rounded-t-lg sm:rounded-lg overflow-hidden flex flex-col max-h-[88dvh] text-ink z-10 pb-[env(safe-area-inset-bottom,0px)]">
        <div className="p-4 border-b border-hairline flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id="model-switcher-title" className="text-sm font-semibold text-ink">Choose a model</h2>
              {source === 'live' && !error && <span className={`${CHIP_BASE} text-action bg-action/10`}>Live</span>}
            </div>
            <p className="text-xs text-ink-muted mt-0.5">Only models that work with your key can be selected.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model picker"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-parchment text-ink transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 border-b border-hairline flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Provider">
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
              className={`min-h-[40px] px-3 rounded-full text-sm font-semibold whitespace-nowrap transition ${
                provider === p.id ? 'bg-action text-on-action' : 'bg-parchment text-ink-soft hover:text-ink'
              }`}
            >
              {p.label}
              {p.id === currentProvider && <span className="ml-1.5" aria-label="key saved">•</span>}
            </button>
          ))}
        </div>

        <div className="p-3 border-b border-hairline space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="search"
              aria-label="Search models"
              placeholder="Search name or id (claude, llama, r1)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-h-[44px] px-4 bg-parchment border border-hairline rounded-full text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-action transition"
            />
            <button
              type="button"
              onClick={() => setWorksOnly((v) => !v)}
              aria-pressed={worksOnly}
              className={`min-h-[44px] px-3 rounded-full text-xs border transition shrink-0 ${
                worksOnly ? 'border-action text-action bg-action/10' : 'border-hairline text-ink-soft'
              }`}
            >
              Works{worksCount ? ` (${worksCount})` : ''}
            </button>
          </div>

          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs" role="group" aria-label="Filter by vendor">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={subFilter === c}
                  onClick={() => setSubFilter(c)}
                  className={`min-h-[36px] px-3 rounded-full border whitespace-nowrap transition ${
                    subFilter === c ? 'border-action text-action bg-action/10' : 'border-hairline text-ink-soft hover:text-ink'
                  }`}
                >
                  {c === 'free' ? 'Free' : c}
                </button>
              ))}
            </div>
          )}

          {hasKeyForProvider && uncheckedVisible.length > 0 && (
            <button
              type="button"
              onClick={() => runChecks(uncheckedVisible)}
              disabled={checkingIds.size > 0}
              className={`${GHOST_BUTTON} w-full min-h-[44px] text-sm disabled:opacity-50`}
            >
              {checkingIds.size > 0 ? 'Checking…' : `Check ${uncheckedVisible.length} visible models`}
            </button>
          )}
          {checkNotice && (
            <p role="alert" className="text-xs text-danger">
              {checkNotice}
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 overscroll-contain" data-lenis-prevent>
          {!hasKeyForProvider && (
            <div className="p-3 rounded-sm border border-action/30 bg-action/10 text-xs text-ink space-y-1">
              <p className="font-semibold">No key saved for {PROVIDERS.find((p) => p.id === provider)?.label}.</p>
              <p>Connect a key for this provider in Settings. Models are listed for reference only.</p>
            </div>
          )}

          {hasKeyForProvider && <FreeModelNotice className="!text-xs" />}

          {error && (
            <ErrorState title={error.title} message={error.message} remedy={error.remedy} actionLabel="Retry" onRetry={() => setReloadToken((n) => n + 1)} className="!p-4" />
          )}

          {!error && source === 'static' && !loading && (
            <p role="status" className="text-xs text-action p-2.5 rounded-sm bg-action/10 border border-action/30">
              Built-in list. Check these models before relying on them.
            </p>
          )}

          {loading && liveModels.length === 0 ? (
            <div className="rounded-sm border border-hairline bg-canvas">
              <ModelListSkeleton rows={5} />
            </div>
          ) : filteredModels.length === 0 ? (
            !error && (
              <div className="p-6 text-center text-sm text-ink-muted space-y-3">
                <p>{liveModels.length === 0 ? 'No models are available for this provider.' : worksOnly ? 'No working models match. Check some models first.' : 'No models match your search.'}</p>
                {(search || subFilter !== 'all' || worksOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSubFilter('all');
                      setWorksOnly(false);
                    }}
                    className={`${GHOST_BUTTON} min-h-[44px] text-xs`}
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
              const check = checks[m.id];
              const checking = checkingIds.has(m.id);
              const works = check?.status === 'ok';
              const failed = check && !works;

              return (
                <button
                  type="button"
                  key={m.id}
                  disabled={!hasKeyForProvider || (Boolean(failed) && !checking)}
                  onClick={() => (works ? handleSelect(m) : void handleTap(m))}
                  className={`w-full text-left p-3 min-h-[64px] rounded-lg border transition flex items-center justify-between gap-3 disabled:cursor-not-allowed ${
                    isSelected ? 'border-action bg-action/10' : 'border-hairline bg-canvas active:bg-parchment'
                  } ${failed ? 'opacity-60' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-ink truncate">{m.name}</span>
                      {isFree && <span className={`px-2 py-0.5 ${CHIP_BASE} text-success bg-success/10`}>Free</span>}
                      {m.recommended && <span className={`px-2 py-0.5 ${CHIP_BASE} text-action bg-action/10`}>Recommended</span>}
                    </div>
                    <p className="text-xs font-mono text-ink-muted truncate mt-0.5">
                      {m.id}
                      {m.contextWindow ? ` • ${m.contextWindow}` : ''}
                    </p>
                    {failed && <p className="text-xs text-danger mt-1">{check.reason}</p>}
                  </div>

                  <div className="shrink-0">
                    {checking ? (
                      <span className={`${CHIP_BASE} font-normal text-action bg-action/10`}>Testing…</span>
                    ) : isSelected ? (
                      <span className={`${CHIP_BASE} bg-action text-on-action`}>Active</span>
                    ) : works ? (
                      <span className={`${CHIP_BASE} text-success bg-success/10`}>Works</span>
                    ) : failed ? (
                      <span className={`${CHIP_BASE} text-danger bg-danger/10`}>Unavailable</span>
                    ) : hasKeyForProvider ? (
                      <span className={`${CHIP_BASE} font-normal text-ink-soft bg-parchment`}>Test</span>
                    ) : (
                      <span className={`${CHIP_BASE} font-normal text-ink-muted bg-parchment`}>Locked</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
          <span>{filteredModels.length} models</span>
          <span>{hasKeyForProvider ? 'Tap Test to check a model' : 'Connect a key to choose'}</span>
        </div>
      </div>
    </div>
  );
}
