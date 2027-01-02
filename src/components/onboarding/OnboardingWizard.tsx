'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { PROVIDER_MODELS_MAP, AiModelOption } from '@/lib/ai/models';
import { DEFAULT_FALLBACK_MODEL, PROVIDER_DEFAULT_MODEL, sanitizeModel } from '@/lib/ai/defaults';
import { fetchProviderModels, validateProviderKey } from '@/lib/ai/models-fetcher';
import { UiError } from '@/lib/errors/ui-errors';
import { isSupabaseSecretKey } from '@/lib/supabase/user-client';
import { ModelListSkeleton } from '@/components/ui/SkeletonLoader';
import { FreeModelNotice, isFreeModelId } from '@/components/ui/FreeModelNotice';
import { useTheme, type ColorMode } from '@/lib/theme/context';

interface OnboardingWizardProps {
  onComplete: () => void;
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const {
    user,
    loginWithGitHub,
    updateTheme,
    updatePlan,
    selectRepo,
    connectAiKey,
    connectSupabase,
    completeOnboarding,
  } = useAuth();

  // Onboarding sequence steps:
  // Step 1: Connect GitHub (Mandatory Identity)
  // Step 2: Select Theme
  // Step 3: Select Workspace Plan
  // Step 4: Select GitHub Repository
  // Step 5: Attach AI Provider Key (BYOK)
  // Step 6: Connect Supabase (Optional)
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(user?.githubConnected ? 2 : 1);

  // Form states
  const { mode: displayMode, setMode: setDisplayMode } = useTheme();
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'builder' | 'pro'>(user?.planId === 'team' ? 'pro' : user?.planId || 'builder');
  
  // Repositories fetched from GitHub API or typed by user
  const [userRepos, setUserRepos] = useState<Array<{ id: number; name: string; full_name: string; default_branch: string }>>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [selectedRepo, setSelectedRepoState] = useState(user?.selectedRepo || '');
  const [selectedBranch, setSelectedBranchState] = useState(user?.selectedBranch || 'main');

  const [aiProvider, setAiProvider] = useState(user?.aiProvider || 'openrouter');
  const [selectedModel, setSelectedModel] = useState(() => sanitizeModel(aiProvider, user?.aiModel));
  const [aiKey, setAiKey] = useState('');
  const [liveModels, setLiveModels] = useState<AiModelOption[]>(() => PROVIDER_MODELS_MAP[aiProvider] || []);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<UiError | null>(null);
  const [modelsSource, setModelsSource] = useState<'live' | 'static' | 'none'>('live');
  const [keyChecking, setKeyChecking] = useState(false);
  const [supabaseUrl, setSupabaseUrl] = useState(user?.supabaseUrl || '');
  const [supabasePublishableKey, setSupabasePublishableKey] = useState(user?.supabasePublishableKey || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch models for the chosen provider. Debounced while the key is being typed, and stale
  // responses are dropped, so out-of-order replies can never overwrite the current list.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(
      () => {
        setLoadingModels(true);
        fetchProviderModels(aiProvider, aiKey.trim() || undefined)
          .then((result) => {
            if (cancelled) return;
            setModelsError(result.error ?? null);
            setModelsSource(result.source);
            if (result.models.length > 0) {
              setLiveModels(result.models);
              if (!result.models.some((m) => m.id === selectedModel)) {
                setSelectedModel(result.models[0].id);
              }
            } else {
              setLiveModels([]);
            }
          })
          .finally(() => {
            if (!cancelled) setLoadingModels(false);
          });
      },
      aiKey.trim() ? 500 : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [aiProvider, aiKey]);

  // Fetch real repositories from GitHub if access token exists
  useEffect(() => {
    if (user?.githubAccessToken) {
      setLoadingRepos(true);
      fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
        headers: {
          Authorization: `Bearer ${user.githubAccessToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setUserRepos(data);
            if (data.length > 0 && !selectedRepo) {
              setSelectedRepoState(data[0].full_name);
              setSelectedBranchState(data[0].default_branch || 'main');
            }
          }
        })
        .catch(() => {})
        .finally(() => setLoadingRepos(false));
    }
  }, [user?.githubAccessToken]);

  const handleStep1GitHub = () => {
    if (!user?.githubConnected) {
      loginWithGitHub();
    } else {
      setStep(2);
    }
  };

  const handleStep2Theme = () => {
    updateTheme('APPLE');
    setStep(3);
  };

  const handleStep3Plan = () => {
    updatePlan(selectedPlan);
    setStep(4);
  };

  const handleStep4Repo = () => {
    if (selectedRepo) {
      selectRepo(selectedRepo, selectedBranch);
    }
    setStep(5);
  };

  const handleStep5AiKey = async () => {
    const trimmedKey = aiKey.trim();
    if (!trimmedKey) {
      setErrorMsg('Add your AI provider API key to power the agent. You can change it later in Settings.');
      return;
    }
    setErrorMsg(null);
    // Test the key with the real provider before saving it.
    setKeyChecking(true);
    const problem = await validateProviderKey(aiProvider, trimmedKey);
    setKeyChecking(false);
    if (problem) {
      setErrorMsg(`${problem.title}. ${problem.message} ${problem.remedy}`);
      return;
    }
    connectAiKey(aiProvider, trimmedKey, selectedModel);
    setStep(6);
  };

  const handleFinish = (skipSupabase = false) => {
    if (!skipSupabase && supabaseUrl && supabasePublishableKey) {
      if (isSupabaseSecretKey(supabasePublishableKey)) {
        setErrorMsg('That is a secret key. Use the publishable key (sb_publishable_...) instead.');
        return;
      }
      connectSupabase(supabaseUrl, supabasePublishableKey);
    }
    completeOnboarding();
    onComplete();
  };

  const displayModes: Array<{ id: ColorMode; label: string }> = [
    { id: 'system', label: 'Match system' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ];

  const GITHUB_MARK_PATH = "M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 font-sans text-ink animate-fade-in">
      <div className="relative w-full max-w-xl p-8 rounded-lg bg-card border border-hairline space-y-6">
        
        {/* Progress Steps Header */}
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="GoCodar" className="w-8 h-8 rounded-sm" />
            <div>
              <h2 className="text-base font-semibold text-ink">Onboarding experience</h2>
              <p className="text-xs text-ink-muted">Step {step} of 6</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all duration-300 ${
                  step === s
                    ? 'w-6 bg-action'
                    : step > s
                    ? 'w-2 bg-success'
                    : 'w-2 bg-ink-muted/40'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-sm bg-danger/10 text-danger text-xs flex items-center gap-2">
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Connect GitHub Identity */}
        {step === 1 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Connect GitHub identity</h3>
              <p className="text-xs text-ink-muted">Your GitHub account is your unique developer identity and source control link.</p>
            </div>

            <div className="p-6 rounded-lg bg-parchment flex flex-col items-center text-center space-y-4">
              <div className="p-4 rounded-lg bg-card">
                <svg className="w-10 h-10 fill-current text-ink" viewBox="0 0 24 24">
                  <path d={GITHUB_MARK_PATH} />
                </svg>
              </div>

              {user?.githubConnected ? (
                <div className="space-y-1">
                  <span className="px-2.5 py-0.5 rounded-full text-xs text-success bg-success/10">
                    Connected as @{user.githubUsername}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-ink-soft">Click below to authorize via GitHub OAuth.</p>
              )}
            </div>

            <button
              onClick={handleStep1GitHub}
              className="w-full inline-flex items-center justify-center gap-3 rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal active:scale-[0.98] transition text-sm"
            >
              {user?.githubConnected ? 'Continue to theme setup →' : 'Connect GitHub & authorize'}
            </button>
          </div>
        )}

        {/* STEP 2: Select Workspace Theme */}
        {step === 2 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Choose display mode</h3>
              <p className="text-xs text-ink-muted">Light or dark. You can change this later from the side panel.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {displayModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDisplayMode(m.id)}
                  className={`p-4 rounded-sm border text-left transition flex flex-col justify-between h-24 ${
                    displayMode === m.id
                      ? 'border-action bg-action/10 text-ink'
                      : 'border-hairline bg-parchment text-ink hover:bg-surface'
                  }`}
                >
                  <span className="text-xs font-normal">{m.label}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep2Theme}
                className="flex-1 inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal transition text-sm"
              >
                Continue to subscription plan →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Select Subscription Plan */}
        {step === 3 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Select workspace plan</h3>
              <p className="text-xs text-ink-muted">Bring your own AI keys. Zero markup token billing.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setSelectedPlan('free')}
                className={`p-4 rounded-sm border text-left transition ${
                  selectedPlan === 'free' ? 'border-action bg-action/10 text-ink' : 'border-hairline bg-parchment text-ink hover:bg-surface'
                }`}
              >
                <h4 className="text-xs font-semibold">Free</h4>
                <p className="text-xs text-ink-muted mb-2">Individual</p>
                <p className="text-lg font-semibold">$0</p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan('builder')}
                className={`p-4 rounded-sm border text-left transition relative ${
                  selectedPlan === 'builder' ? 'border-action bg-action/10 text-ink' : 'border-hairline bg-parchment text-ink hover:bg-surface'
                }`}
              >
                <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full text-xs bg-action text-on-action">Pro</span>
                <h4 className="text-xs font-semibold">Builder</h4>
                <p className="text-xs text-ink-muted mb-2">Indie hacker</p>
                <p className="text-lg font-semibold">$12<span className="text-xs font-normal text-ink-muted">/mo</span></p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan('pro')}
                className={`p-4 rounded-sm border text-left transition ${
                  selectedPlan === 'pro' ? 'border-action bg-action/10 text-ink' : 'border-hairline bg-parchment text-ink hover:bg-surface'
                }`}
              >
                <h4 className="text-xs font-semibold">Pro</h4>
                <p className="text-xs text-ink-muted mb-2">Power user</p>
                <p className="text-lg font-semibold">$25<span className="text-xs font-normal text-ink-muted">/mo</span></p>
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep3Plan}
                className="flex-1 inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal transition text-sm"
              >
                Continue to GitHub repositories →
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Select GitHub Repository to Work On */}
        {step === 4 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Select GitHub repository</h3>
              <p className="text-xs text-ink-muted">Choose which repository to clone and link with your AI agent.</p>
            </div>

            <div className="space-y-3">
              {loadingRepos ? (
                <div className="p-6 text-center text-xs text-ink-muted flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 animate-spin text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Fetching your GitHub repositories...
                </div>
              ) : userRepos.length > 0 ? (
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Repository</label>
                  <select
                    value={selectedRepo}
                    onChange={(e) => setSelectedRepoState(e.target.value)}
                    className="w-full px-4 py-3 rounded-full bg-parchment border border-hairline text-xs text-ink focus:outline-none transition"
                  >
                    {userRepos.map((r) => (
                      <option key={r.id} value={r.full_name}>
                        {r.full_name} ({r.default_branch || 'main'})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Repository (e.g. username/repo)</label>
                  <input
                    type="text"
                    value={selectedRepo}
                    onChange={(e) => setSelectedRepoState(e.target.value)}
                    placeholder="e.g. your-username/my-project"
                    className="w-full px-4 py-3 rounded-full bg-parchment border border-hairline text-xs text-ink focus:outline-none transition"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep4Repo}
                className="flex-1 inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal transition text-sm"
              >
                Continue to AI provider setup →
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Attach AI Provider Key (BYOK) */}
        {step === 5 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Attach AI provider key (BYOK)</h3>
              <p className="text-xs text-ink-muted">Encrypted at rest using AES-256-GCM. Direct provider billing.</p>
            </div>

            <div className="p-5 rounded-lg bg-parchment space-y-4">
              <div>
                <label htmlFor="ob-provider" className="block text-xs font-semibold text-ink mb-1.5">AI provider</label>
                <select
                  id="ob-provider"
                  value={aiProvider}
                  onChange={(e) => {
                    const next = e.target.value;
                    setAiProvider(next);
                    // Switching provider moves to that provider's current default model.
                    setSelectedModel(PROVIDER_DEFAULT_MODEL[next] ?? DEFAULT_FALLBACK_MODEL);
                    setLiveModels(PROVIDER_MODELS_MAP[next] || []);
                    setErrorMsg(null);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-card border border-hairline text-xs text-ink focus:outline-none transition"
                >
                  <option value="openrouter">OpenRouter (many models, includes free tier)</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="gemini">Google Gemini</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="ob-model" className="block text-xs font-semibold text-ink">Model</label>
                  {!loadingModels && liveModels.length > 0 && (
                    <span className="text-xs text-ink-muted">
                      {modelsSource === 'live' ? `${liveModels.length} available` : 'Built-in list'}
                    </span>
                  )}
                </div>

                {modelsError && (
                  <div role="alert" className="mb-2 p-3 rounded-sm bg-danger/10 text-xs text-danger space-y-1">
                    <p className="font-semibold">{modelsError.title}</p>
                    <p>{modelsError.message}</p>
                  </div>
                )}

                {!modelsError && modelsSource === 'static' && !loadingModels && (
                  <p role="status" className="mb-2 text-xs text-ink-soft">
                    Built-in list. Add your key to see the models your account can use.
                  </p>
                )}

                {loadingModels && liveModels.length === 0 ? (
                  <div className="rounded-sm bg-card border border-hairline">
                    <ModelListSkeleton rows={3} />
                  </div>
                ) : liveModels.length === 0 ? (
                  <p className="text-xs text-ink-muted p-3 rounded-sm border border-dashed border-hairline">
                    No models are available for this provider yet. Check your key or try another provider.
                  </p>
                ) : (
                  <select
                    id="ob-model"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-card border border-hairline text-xs text-ink focus:outline-none transition font-mono"
                  >
                    {liveModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.contextWindow ? `(${m.contextWindow})` : ''}
                        {m.unverified ? ' (unverified)' : ''}
                      </option>
                    ))}
                  </select>
                )}

                {isFreeModelId(selectedModel, liveModels.find((m) => m.id === selectedModel)?.isFree) && (
                  <div className="mt-2">
                    <FreeModelNotice />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="ob-key" className="block text-xs font-semibold text-ink mb-1.5">API key</label>
                <input
                  id="ob-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={aiKey}
                  onChange={(e) => setAiKey(e.target.value)}
                  placeholder="Paste your API key"
                  aria-describedby="ob-key-help"
                  className="w-full min-h-[44px] px-4 py-3 rounded-sm bg-card border border-hairline text-xs text-ink font-mono placeholder:text-ink-muted focus:outline-none transition"
                />
                <p id="ob-key-help" className="mt-1.5 text-xs text-ink-muted">
                  We test the key with your provider before saving. It is stored encrypted and never shown again.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(4)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep5AiKey}
                disabled={keyChecking}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus disabled:opacity-60 text-on-action px-[22px] py-[11px] font-normal transition text-sm"
              >
                {keyChecking ? 'Checking key with provider…' : 'Test key & continue →'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: Optional Supabase Connection */}
        {step === 6 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-semibold text-ink">Connect Supabase backend (optional)</h3>
              <p className="text-xs text-ink-muted">Connect your custom Supabase database, or skip to enter the workspace.</p>
            </div>

            <div className="p-5 rounded-lg bg-parchment space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">Supabase project URL</label>
                <input
                  type="url"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="w-full px-4 py-2.5 rounded-full bg-card border border-hairline text-xs text-ink font-mono placeholder:text-ink-muted focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">Publishable key</label>
                <input
                  type="password"
                  value={supabasePublishableKey}
                  onChange={(e) => setSupabasePublishableKey(e.target.value)}
                  placeholder="sb_publishable_..."
                  className="w-full px-4 py-2.5 rounded-sm bg-card border border-hairline text-xs text-ink font-mono placeholder:text-ink-muted focus:outline-none transition"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleFinish(true)}
                className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
              >
                Skip & open workspace
              </button>
              <button
                onClick={() => handleFinish(false)}
                className="flex-1 inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal transition text-sm"
              >
                Complete onboarding & start →
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
