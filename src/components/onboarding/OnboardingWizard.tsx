'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

interface OnboardingWizardProps {
  onComplete: () => void;
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { user, updatePlan, connectGitHub, connectAiKey, connectSupabase, completeOnboarding } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form states
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'builder' | 'pro'>('builder');
  const [githubUser, setGithubUser] = useState(user?.githubUsername || '');
  const [aiProvider, setAiProvider] = useState('openrouter');
  const [aiKey, setAiKey] = useState('');
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStep1Plan = () => {
    updatePlan(selectedPlan);
    setStep(2);
  };

  const handleStep2GitHub = () => {
    if (!githubUser.trim()) {
      setErrorMsg('Please enter your GitHub username or connect your account.');
      return;
    }
    setErrorMsg(null);
    connectGitHub(githubUser.trim());
    setStep(3);
  };

  const handleStep3AiKey = () => {
    if (!aiKey.trim()) {
      setErrorMsg('API Key is required to power your AI development agent.');
      return;
    }
    setErrorMsg(null);
    connectAiKey(aiProvider, aiKey.trim());
    setStep(4);
  };

  const handleStep4SupabaseFinish = (skip = false) => {
    if (!skip && supabaseUrl && supabaseAnonKey) {
      connectSupabase(supabaseUrl, supabaseAnonKey);
    }
    completeOnboarding();
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-fade-in font-sans text-white">
      <div className="relative w-full max-w-xl p-8 rounded-3xl bg-[#121215] border border-white/15 shadow-2xl space-y-6">
        
        {/* Step Indicator Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="GoCodar" className="w-8 h-8 rounded-lg shadow-md" />
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Setup Your AI Workspace</h2>
              <p className="text-xs text-white/60">Step {step} of 4</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {[1, 2, 3, 4].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all ${
                  step === s ? 'w-6 bg-[#2997ff]' : step > s ? 'w-2 bg-emerald-400' : 'w-2 bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Select Plan */}
        {step === 1 && (
          <div className="space-y-5 animate-fade-in">
            <div className="text-center max-w-md mx-auto">
              <h3 className="text-xl font-extrabold text-white mb-1">Select Subscription Plan</h3>
              <p className="text-xs text-white/60">Zero token markups. Pay your AI provider directly.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Free */}
              <button
                type="button"
                onClick={() => setSelectedPlan('free')}
                className={`p-4 rounded-2xl border text-left transition ${
                  selectedPlan === 'free'
                    ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <h4 className="text-sm font-bold text-white mb-0.5">Free</h4>
                <p className="text-[11px] text-white/60 mb-2">Personal projects</p>
                <p className="text-xl font-extrabold text-white">$0</p>
              </button>

              {/* Builder */}
              <button
                type="button"
                onClick={() => setSelectedPlan('builder')}
                className={`p-4 rounded-2xl border text-left transition relative ${
                  selectedPlan === 'builder'
                    ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#2997ff] text-white">
                  Popular
                </span>
                <h4 className="text-sm font-bold text-white mb-0.5">Builder</h4>
                <p className="text-[11px] text-white/60 mb-2">Indie hackers</p>
                <p className="text-xl font-extrabold text-white">$12<span className="text-xs font-normal text-white/60">/mo</span></p>
              </button>

              {/* Pro */}
              <button
                type="button"
                onClick={() => setSelectedPlan('pro')}
                className={`p-4 rounded-2xl border text-left transition ${
                  selectedPlan === 'pro'
                    ? 'border-[#2997ff] bg-[#2997ff]/10 shadow-lg'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <h4 className="text-sm font-bold text-white mb-0.5">Pro</h4>
                <p className="text-[11px] text-white/60 mb-2">Power users</p>
                <p className="text-xl font-extrabold text-white">$25<span className="text-xs font-normal text-white/60">/mo</span></p>
              </button>
            </div>

            <button
              onClick={handleStep1Plan}
              className="w-full py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
            >
              Continue to GitHub Setup &rarr;
            </button>
          </div>
        )}

        {/* STEP 2: Connect GitHub Account (Mandatory) */}
        {step === 2 && (
          <div className="space-y-5 animate-fade-in">
            <div className="text-center max-w-md mx-auto">
              <h3 className="text-xl font-extrabold text-white mb-1">Connect GitHub Account</h3>
              <p className="text-xs text-white/60">Your GitHub repositories are the single source of truth for your code.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">GitHub Username / Handle</label>
                <input
                  type="text"
                  required
                  value={githubUser}
                  onChange={(e) => setGithubUser(e.target.value)}
                  placeholder="e.g. your-github-handle"
                  className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-sm text-white focus:outline-none focus:border-[#2997ff] transition"
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-white/60">OAuth Status:</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Ready to connect
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep2GitHub}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Connect & Continue &rarr;
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Attach AI Provider API Key (Mandatory) */}
        {step === 3 && (
          <div className="space-y-5 animate-fade-in">
            <div className="text-center max-w-md mx-auto">
              <h3 className="text-xl font-extrabold text-white mb-1">Attach AI Provider Key (BYOK)</h3>
              <p className="text-xs text-white/60">Encrypted at rest using AES-256-GCM. Never shared or mark-up billed.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">Select AI Provider</label>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-[#2997ff] transition"
                >
                  <option value="openrouter">OpenRouter (Recommended - Access all models)</option>
                  <option value="openai">OpenAI (GPT-4o, GPT-4 Turbo)</option>
                  <option value="anthropic">Anthropic (Claude 3.5 Sonnet)</option>
                  <option value="gemini">Google Gemini Pro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">API Key Secret</label>
                <input
                  type="password"
                  required
                  value={aiKey}
                  onChange={(e) => setAiKey(e.target.value)}
                  placeholder="sk-or-v1-..."
                  className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-sm text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleStep3AiKey}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Save Key & Continue &rarr;
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Optional Supabase Setup */}
        {step === 4 && (
          <div className="space-y-5 animate-fade-in">
            <div className="text-center max-w-md mx-auto">
              <h3 className="text-xl font-extrabold text-white mb-1">Custom Supabase Project (Optional)</h3>
              <p className="text-xs text-white/60">Connect your custom Supabase database project, or skip and add later in Settings.</p>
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
                <label className="block text-xs font-medium text-white/70 mb-1.5">Supabase Anon Key</label>
                <input
                  type="password"
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1Ni..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white font-mono placeholder-white/30 focus:outline-none focus:border-[#2997ff] transition"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleStep4SupabaseFinish(true)}
                className="py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Skip for Now
              </button>

              <button
                onClick={() => handleStep4SupabaseFinish(false)}
                className="flex-1 py-3.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-sm shadow-md"
              >
                Complete Onboarding & Open Workspace &rarr;
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
