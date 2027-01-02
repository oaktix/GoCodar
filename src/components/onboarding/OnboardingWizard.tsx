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
import { ThemePreset, PRESET_COLORS } from '@/lib/theme/context';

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
  const [selectedTheme, setSelectedTheme] = useState<ThemePreset>(user?.theme as ThemePreset || 'OCEAN');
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
    updateTheme(selectedTheme);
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

  const themeNames: Record<ThemePreset, string> = {
    OCEAN: 'Ocean Wave',
    EMBER: 'Ember Glow',
    FOREST: 'Forest Emerald',
    TEAL: 'Teal Abyss',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-2xl font-sans text-white animate-fade-in">
      <div className="relative w-full max-w-xl p-8 rounded-3xl bg-[#121215] border border-white/15 shadow-2xl space-y-6">
        
        {/* Animated Progress Steps Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="GoCodar" className="w-8 h-8 rounded-xl shadow-md" />
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Onboarding Experience</h2>
              <p className="text-xs text-white/60">Step {step} of 6</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all duration-300 ${
                  step === s
                    ? 'w-6 bg-[#2997ff]'
                    : step > s
                    ? 'w-2 bg-emerald-400'
                    : 'w-2 bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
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
              <h3 className="text-xl font-extrabold text-white">Connect GitHub Identity</h3>
              <p className="text-xs text-white/60">Your GitHub account is your unique developer identity and source control link.</p>
            </div>

            <div className="p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center text-center space-y-4">
              <div className="p-4 rounded-2xl bg-white/10">
                <svg className="w-10 h-10 fill-current text-white" viewBox="0 0 24 24">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
              </div>

              {user?.githubConnected ? (
                <div className="space-y-1">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Connected as @{user.githubUsername}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-white/70">Click below to authorize via GitHub OAuth.</p>
              )}
            </div>

            <button
              onClick={handleStep1GitHub}
              className="w-full py-4 px-6 rounded-2xl font-bold bg-white text-black hover:bg-white/90 active:scale-[0.98] transition flex items-center justify-center gap-3 text-sm shadow-xl"
            >
              {user?.githubConnected ? 'Continue to Theme Setup &rarr;' : 'Connect GitHub & Authorize'}
            </button>
          </div>
        )}

        {/* STEP 2: Select Workspace Theme */}
        {step === 2 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-extrabold text-white">Choose Workspace Aesthetic</h3>
              <p className="text-xs text-white/60">Select your preferred color palette and theme mode.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(themeNames) as ThemePreset[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTheme(t)}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between h-24 ${
                    selectedTheme === t
                      ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <span className="text-xs font-bold">{themeNames[t]}</span>
                  <div
                    className="w-full h-3 rounded-lg"
                    style={{ backgroundColor: PRESET_COLORS[t].primary }}
                  />
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep2Theme}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Continue to Subscription Plan &rarr;
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Select Subscription Plan */}
        {step === 3 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-extrabold text-white">Select Workspace Plan</h3>
              <p className="text-xs text-white/60">Bring your own AI keys. Zero markup token billing.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setSelectedPlan('free')}
                className={`p-4 rounded-2xl border text-left transition ${
                  selectedPlan === 'free' ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <h4 className="text-xs font-bold">Free</h4>
                <p className="text-[10px] text-white/60 mb-2">Individual</p>
                <p className="text-lg font-black">$0</p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan('builder')}
                className={`p-4 rounded-2xl border text-left transition relative ${
                  selectedPlan === 'builder' ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full text-[8px] font-bold bg-[#2997ff] text-white">PRO</span>
                <h4 className="text-xs font-bold">Builder</h4>
                <p className="text-[10px] text-white/60 mb-2">Indie Hacker</p>
                <p className="text-lg font-black">$12<span className="text-[10px] font-normal text-white/60">/mo</span></p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan('pro')}
                className={`p-4 rounded-2xl border text-left transition ${
                  selectedPlan === 'pro' ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <h4 className="text-xs font-bold">Pro</h4>
                <p className="text-[10px] text-white/60 mb-2">Power User</p>
                <p className="text-lg font-black">$25<span className="text-[10px] font-normal text-white/60">/mo</span></p>
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep3Plan}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Continue to GitHub Repositories &rarr;
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Select GitHub Repository to Work On */}
        {step === 4 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-extrabold text-white">Select GitHub Repository</h3>
              <p className="text-xs text-white/60">Choose which repository to clone and link with your AI agent.</p>
            </div>

            <div className="space-y-3">
              {loadingRepos ? (
                <div className="p-6 text-center text-xs text-white/60 flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 animate-spin text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Fetching your GitHub repositories...
                </div>
              ) : userRepos.length > 0 ? (
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">Repository</label>
                  <select
                    value={selectedRepo}
                    onChange={(e) => setSelectedRepoState(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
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
                  <label className="block text-xs font-medium text-white/70 mb-1.5">Repository (e.g. username/repo)</label>
                  <input
                    type="text"
                    value={selectedRepo}
                    onChange={(e) => setSelectedRepoState(e.target.value)}
                    placeholder="e.g. your-username/my-project"
                    className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(3)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep4Repo}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Continue to AI Provider Setup &rarr;
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Attach AI Provider Key (BYOK) */}
        {step === 5 && (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center max-w-md mx-auto space-y-1">
              <h3 className="text-xl font-extrabold text-white">Attach AI Provider Key (BYOK)</h3>
              <p className="text-xs text-white/60">Encrypted at rest using AES-256-GCM. Direct provider billing.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
              <div>
                <label htmlFor="ob-provider" className="block text-xs font-medium text-white/70 mb-1.5">AI Provider</label>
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
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997ff] transition"
                >
                  <option value="openrouter">OpenRouter (many models, includes free tier)</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="gemini">Google Gemini</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="ob-model" className="block text-xs font-medium text-white/70">Model</label>
                  {!loadingModels && liveModels.length > 0 && (
                    <span className="text-[10px] text-white/40 font-mono">
                      {modelsSource === 'live' ? `${liveModels.length} available` : 'built-in list'}
                    </span>
                  )}
                </div>

                {modelsError && (
                  <div role="alert" className="mb-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 space-y-1">
                    <p className="font-semibold">{modelsError.title}</p>
                    <p className="text-rose-300/80">{modelsError.message}</p>
                  </div>
                )}

                {!modelsError && modelsSource === 'static' && !loadingModels && (
                  <p role="status" className="mb-2 text-[11px] text-amber-300">
                    Built-in list. Add your key to see the models your account can use.
                  </p>
                )}

                {loadingModels && liveModels.length === 0 ? (
                  <div className="rounded-2xl bg-black/40 border border-white/10">
                    <ModelListSkeleton rows={3} />
                  </div>
                ) : liveModels.length === 0 ? (
                  <p className="text-xs text-white/50 p-3 rounded-2xl border border-dashed border-white/15">
                    No models are available for this provider yet. Check your key or try another provider.
                  </p>
                ) : (
                  <select
                    id="ob-model"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997ff] transition font-mono"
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
                <label htmlFor="ob-key" className="block text-xs font-medium text-white/70 mb-1.5">API key</label>
                <input
                  id="ob-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={aiKey}
                  onChange={(e) => setAiKey(e.target.value)}
                  placeholder="Paste your API key"
                  aria-describedby="ob-key-help"
                  className="w-full min-h-[44px] px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-xs text-white font-mono placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997ff] transition"
                />
                <p id="ob-key-help" className="mt-1.5 text-[11px] text-white/45">
                  We test the key with your provider before saving. It is stored encrypted and never shown again.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(4)}
                className="min-h-[44px] py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep5AiKey}
                disabled={keyChecking}
                className="flex-1 min-h-[44px] py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-60 text-white transition text-sm shadow-md"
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
              <h3 className="text-xl font-extrabold text-white">Connect Supabase Backend (Optional)</h3>
              <p className="text-xs text-white/60">Connect your custom Supabase database, or skip to enter the workspace.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">Supabase Project URL</label>
                <input
                  type="url"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">Publishable key</label>
                <input
                  type="password"
                  value={supabasePublishableKey}
                  onChange={(e) => setSupabasePublishableKey(e.target.value)}
                  placeholder="sb_publishable_..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleFinish(true)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Skip & Open Workspace
              </button>
              <button
                onClick={() => handleFinish(false)}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Complete Onboarding & Start &rarr;
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
